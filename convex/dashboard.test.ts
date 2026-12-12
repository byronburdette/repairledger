import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import { monthEnds } from "./lib/figures";
import schema from "./schema";

// A small worked example. Every expected number below was worked out by hand.
//
// Purchases ($128 in all):
//   Dec 1  Lot, $100: phone $60, two screens $15 each, heat gun (tool) $10
//   Dec 2  Solder, $8, consumable
//   Dec 3  Scrap lot, $20: scrap phone $20
// Repair: the phone with one screen, cost $75.
// Sales:
//   Dec 10  sold: the repair $150 and the scrap phone's camera $12,
//           fees $16.20, shipping $8.10. Split by price (150:12), the repair
//           carries $15.00 + $7.50 = $22.50 and the camera $1.20 + $0.60.
//   Dec 12  sold: the heat gun $7, no fees.
//   listed: the other screen $25. Listed sales don't count.
// Dec 20: the scrap phone is disposed of.
async function setup() {
	const t = convexTest(schema);
	const create = (fields: object) =>
		t.mutation(api.purchase.create, {
			market: "ebay",
			isConsumable: false,
			groups: [],
			...(fields as {
				title: string;
				cost: number;
				purchaseDate: string;
			}),
		});
	const lotId = await create({
		title: "Lot",
		cost: 10000,
		purchaseDate: "2026-12-01",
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
			{ itemType: "tool", title: "Heat gun", quantity: 1, cost: 1000 },
		],
	});
	await create({
		title: "Solder",
		cost: 800,
		purchaseDate: "2026-12-02",
		isConsumable: true,
	});
	const scrapLotId = await create({
		title: "Scrap lot",
		cost: 2000,
		purchaseDate: "2026-12-03",
		groups: [
			{
				itemType: "device",
				deviceType: "phone",
				title: "Broken phone",
				isScrap: true,
				quantity: 1,
				cost: 2000,
			},
		],
	});
	const lot = (await t.query(api.purchase.get, { purchaseId: lotId }))!;
	const scrap = (await t.query(api.purchase.get, {
		purchaseId: scrapLotId,
	}))!.devices[0];
	const [screen1, screen2] = lot.parts;

	const repairId = await t.mutation(api.repair.create, {
		deviceId: lot.devices[0]._id,
	});
	await t.mutation(api.repair.addPart, { repairId, partId: screen1._id });

	const sale = { market: "ebay" as const, fees: 0, shippingCost: 0 };
	await t.mutation(api.sale.create, {
		...sale,
		fees: 1620,
		shippingCost: 810,
		saleDate: "2026-12-10",
		lines: [
			{ lineType: "repair", repairId, price: 15000 },
			{
				lineType: "scrap",
				scrapDeviceId: scrap._id,
				price: 1200,
				note: "Camera",
			},
		],
	});
	await t.mutation(api.sale.create, {
		...sale,
		saleDate: "2026-12-12",
		lines: [{ lineType: "tool", toolId: lot.tools[0]._id, price: 700 }],
	});
	await t.mutation(api.sale.create, {
		...sale,
		lines: [{ lineType: "part", partId: screen2._id, price: 2500 }],
	});
	await t.mutation(api.inventory.dispose, {
		item: { itemType: "device", itemId: scrap._id },
		disposeDate: "2026-12-20",
	});
	const figures = (asOf: string) => t.query(api.dashboard.figures, { asOf });
	return { t, figures, repairId, scrapId: scrap._id };
}

test("the worked example at the end of the year", async () => {
	const { figures, repairId, scrapId } = await setup();
	expect(await figures("2026-12-31")).toMatchObject({
		totalInvested: 12800,
		totalSales: 16900, // 150 + 12 + 7
		fees: 1620,
		shippingCost: 810,
		cashPosition: 1670, // 169 − 16.20 − 8.10 − 128
		inventoryValue: 1500, // only the listed screen; scrap phone disposed
		profit: 3170, // 16.70 + 15
		overhead: 1800, // heat gun 10 + solder 8
		revenueByType: {
			repair: 15000,
			device: 0,
			part: 0,
			tool: 700,
			scrap: 1200,
		},
		repairs: [
			{
				repairId,
				saleDate: "2026-12-10",
				price: 15000,
				share: 2250,
				cost: 7500,
				profit: 5250, // 150 − 22.50 − 75
			},
		],
		scrapDevices: [
			{
				deviceId: scrapId,
				partsSold: 1,
				isSoldWhole: false,
				isDone: true, // disposed of
				income: 1200,
				share: 180,
				cost: 2000,
				net: -980, // 12 − 1.80 − 20
			},
		],
	});
});

test("figures leave out what happened after the date", async () => {
	const { figures } = await setup();
	// Before the heat gun sold and before the scrap phone was disposed of.
	expect(await figures("2026-12-11")).toMatchObject({
		totalSales: 16200,
		cashPosition: 970, // 162 − 24.30 − 128
		inventoryValue: 3500, // listed screen 15 + scrap phone 20
		profit: 4470,
		scrapDevices: [{ isDone: false }],
	});
	// Everything bought, nothing sold: profit is minus the overhead.
	expect(await figures("2026-12-05")).toMatchObject({
		totalInvested: 12800,
		totalSales: 0,
		cashPosition: -12800,
		inventoryValue: 11000, // phone 60 + screens 30 + scrap phone 20
		profit: -1800,
		repairs: [],
	});
	// Before the scrap lot was bought.
	expect(await figures("2026-12-02")).toMatchObject({
		totalInvested: 10800,
		inventoryValue: 9000,
		scrapDevices: [],
	});
});

test("profit history ends on the dashboard's profit", async () => {
	const { t, figures } = await setup();
	const history = await t.query(api.dashboard.history, {
		asOf: "2027-01-15",
	});
	expect(history.map((point) => [point.asOf, point.profit])).toEqual([
		["2026-12-31", 3170], // as in the worked example
		["2027-01-15", 3170],
	]);
	expect(history.at(-1)!.profit).toBe((await figures("2027-01-15")).profit);
});

test("monthEnds covers each month, ending on the date given", () => {
	expect(monthEnds("2026-11-20", "2027-02-10")).toEqual([
		"2026-11-30",
		"2026-12-31",
		"2027-01-31",
		"2027-02-10",
	]);
	expect(monthEnds("2028-02-01", "2028-03-31")).toEqual([
		"2028-02-29", // leap year
		"2028-03-31",
	]);
	expect(monthEnds("2026-12-05", "2026-12-05")).toEqual(["2026-12-05"]);
});
