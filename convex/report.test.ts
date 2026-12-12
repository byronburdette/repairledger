import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

// 2026: a lot (phone $60, two screens $15 each) on Nov 1, and $5 of solder
//       on Dec 1. One screen sells Dec 20 for $25 with $2 fees.
// 2027: a heat gun for $10 on Jan 10. The phone sells Feb 1 for $100, with
//       $10 fees and $5 shipping. The other screen is only listed.
async function setup() {
	const t = convexTest(schema);
	const purchase = {
		market: "ebay" as const,
		isConsumable: false,
		groups: [],
	};
	const lotId = await t.mutation(api.purchase.create, {
		...purchase,
		title: "Lot",
		seller: "=cmd()", // a hostile title stays plain text in the CSV
		cost: 9000,
		purchaseDate: "2026-11-01",
		groups: [
			{
				itemType: "device",
				deviceType: "phone",
				title: "Pixel",
				isScrap: false,
				quantity: 1,
				cost: 6000,
			},
			{ itemType: "part", title: "Screen", quantity: 2, cost: 3000 },
		],
	});
	await t.mutation(api.purchase.create, {
		...purchase,
		title: "Solder",
		cost: 500,
		isConsumable: true,
		purchaseDate: "2026-12-01",
	});
	await t.mutation(api.purchase.create, {
		...purchase,
		title: "Heat gun",
		cost: 1000,
		purchaseDate: "2027-01-10",
		groups: [
			{ itemType: "tool", title: "Heat gun", quantity: 1, cost: 1000 },
		],
	});
	const lot = (await t.query(api.purchase.get, { purchaseId: lotId }))!;
	const [screen1, screen2] = lot.parts;
	const sale = { market: "ebay" as const, fees: 0, shippingCost: 0 };
	await t.mutation(api.sale.create, {
		...sale,
		fees: 200,
		saleDate: "2026-12-20",
		lines: [{ lineType: "part", partId: screen1._id, price: 2500 }],
	});
	await t.mutation(api.sale.create, {
		...sale,
		fees: 1000,
		shippingCost: 500,
		saleDate: "2027-02-01",
		customer: "Sam",
		lines: [
			{ lineType: "device", deviceId: lot.devices[0]._id, price: 10000 },
		],
	});
	await t.mutation(api.sale.create, {
		...sale,
		lines: [{ lineType: "part", partId: screen2._id, price: 4000 }],
	});
	return t;
}

test("years lists years with purchases or completed sales", async () => {
	const t = await setup();
	expect(await t.query(api.report.years)).toEqual([2027, 2026]);
});

test("2026: what was bought and sold, and what was left at year end", async () => {
	const t = await setup();
	const report = await t.query(api.report.year, { year: 2026 });
	expect(report.summary).toEqual({
		purchases: 9500,
		sales: 2500,
		feesAndShipping: 200,
		openingInventory: 0,
		closingInventory: 7500, // phone 60 + unsold screen 15
	});
	expect(report.purchases).toMatchObject([
		{ title: "Lot", items: "1 device, 2 parts", cost: 9000 },
		{ title: "Solder", isConsumable: true, items: "", cost: 500 },
	]);
	expect(report.sales).toMatchObject([
		{
			item: "Screen",
			lineType: "part",
			price: 2500,
			share: 200,
			net: 2300,
		},
	]);
	// The phone was bought in 2026 and sold in 2027, so it's in 2026's
	// year-end inventory.
	expect(report.inventory.map((row) => [row.title, row.cost])).toEqual([
		["Pixel", 6000],
		["Screen", 1500],
	]);
});

test("2027: the phone has left inventory; the listed screen hasn't", async () => {
	const t = await setup();
	const report = await t.query(api.report.year, { year: 2027 });
	expect(report.summary).toEqual({
		purchases: 1000,
		sales: 10000,
		feesAndShipping: 1500,
		openingInventory: 7500, // same as 2026's closing inventory
		closingInventory: 1500,
	});
	expect(report.sales).toMatchObject([
		{
			item: "Pixel",
			customer: "Sam",
			price: 10000,
			share: 1500,
			net: 8500,
		},
	]);
	expect(report.inventory.map((row) => row.title)).toEqual(["Screen"]);
});
