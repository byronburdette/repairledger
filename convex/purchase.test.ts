import { convexTest, type TestConvex } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const purchase = {
	title: "Lot of phones",
	market: "ebay" as const,
	cost: 10000,
	isConsumable: false,
	purchaseDate: "2026-12-01",
};

const phones = {
	itemType: "device" as const,
	deviceType: "phone" as const,
	title: "Pixel 8",
	quantity: 3,
	cost: 1000,
	isScrap: false,
};

// Everything in the database, to check both what was and wasn't saved.
function allRows(t: TestConvex<typeof schema>) {
	return t.run(async (ctx) => ({
		purchases: await ctx.db.query("purchase").collect(),
		devices: await ctx.db.query("device").collect(),
		parts: await ctx.db.query("part").collect(),
		tools: await ctx.db.query("tool").collect(),
	}));
}

describe("purchase.create", () => {
	test("creates one row per unit, with each group's cost split", async () => {
		const t = convexTest(schema);
		const purchaseId = await t.mutation(api.purchase.create, {
			...purchase,
			title: "  Lot of phones ",
			seller: "  ",
			groups: [
				{ ...phones, note: " cracked " },
				{ itemType: "part", title: "Screen", quantity: 2, cost: 8001 },
				{ itemType: "tool", title: "Heat gun", quantity: 1, cost: 999 },
			],
		});

		const rows = await allRows(t);
		expect(rows.purchases).toHaveLength(1);
		expect(rows.purchases[0]).toMatchObject({
			_id: purchaseId,
			title: "Lot of phones",
		});
		expect(rows.purchases[0]).not.toHaveProperty("seller");

		expect(rows.devices.map((row) => row.cost)).toEqual([334, 333, 333]);
		expect(rows.devices[0]).toMatchObject({
			purchaseId,
			type: "phone",
			title: "Pixel 8",
			isAvailable: true,
			isScrap: false,
			note: "cracked",
		});
		expect(rows.parts.map((row) => row.cost)).toEqual([4001, 4000]);
		expect(rows.tools.map((row) => row.cost)).toEqual([999]);
	});

	test("saves a consumable purchase with no item rows", async () => {
		const t = convexTest(schema);
		await t.mutation(api.purchase.create, {
			...purchase,
			isConsumable: true,
			groups: [],
		});
		const rows = await allRows(t);
		expect(rows.purchases).toMatchObject([{ isConsumable: true }]);
		expect(rows.devices).toEqual([]);
	});

	const exact = { ...phones, cost: 10000 };
	test.each([
		["costs that don't add up", { groups: [phones] }, /add up to \$10\.00/],
		["no items", { groups: [] }, /at least one item/],
		[
			"items on a consumable",
			{ isConsumable: true, groups: [exact] },
			/can't have items/,
		],
		["zero units", { groups: [{ ...exact, quantity: 0 }] }, /at least 1/],
		["part units", { groups: [{ ...exact, quantity: 1.5 }] }, /at least 1/],
		[
			"too many units",
			{ groups: [{ ...exact, quantity: 501 }] },
			/at most/,
		],
		["a blank title", { title: " ", groups: [exact] }, /Title is required/],
		[
			"a blank item title",
			{ groups: [{ ...exact, title: " " }] },
			/Item title is required/,
		],
		[
			"an impossible date",
			{ purchaseDate: "2026-02-30", groups: [exact] },
			/valid date/,
		],
		[
			"an unsafe link",
			{ listingUrl: "javascript:alert(1)", groups: [exact] },
			/https/,
		],
		["fractions of a cent", { cost: 10.5, groups: [exact] }, /cents/],
	])("rejects %s and saves nothing", async (_, changes, message) => {
		const t = convexTest(schema);
		await expect(
			t.mutation(api.purchase.create, { ...purchase, ...changes }),
		).rejects.toThrow(message);

		const rows = await allRows(t);
		expect(Object.values(rows).flat()).toEqual([]);
	});
});

test("purchase.list shows the newest purchase date first", async () => {
	const t = convexTest(schema);
	for (const purchaseDate of ["2026-03-01", "2026-12-01", "2025-06-01"]) {
		await t.mutation(api.purchase.create, {
			...purchase,
			purchaseDate,
			isConsumable: true,
			groups: [],
		});
	}
	const list = await t.query(api.purchase.list);
	expect(list.map((row) => row.purchaseDate)).toEqual([
		"2026-12-01",
		"2026-03-01",
		"2025-06-01",
	]);
});

test("purchase.list counts each purchase's own items", async () => {
	const t = convexTest(schema);
	await t.mutation(api.purchase.create, {
		...purchase,
		title: "Mixed",
		purchaseDate: "2026-12-03",
		groups: [
			{ ...phones, quantity: 2, cost: 9000 },
			{ itemType: "part", title: "Screen", quantity: 3, cost: 1000 },
		],
	});
	await t.mutation(api.purchase.create, {
		...purchase,
		title: "Tool",
		purchaseDate: "2026-12-02",
		groups: [
			{ itemType: "tool", title: "Heat gun", quantity: 1, cost: 10000 },
		],
	});
	await t.mutation(api.purchase.create, {
		...purchase,
		title: "Solder",
		isConsumable: true,
		groups: [],
	});

	const list = await t.query(api.purchase.list);
	expect(list.map((row) => [row.title, row.itemCounts])).toEqual([
		["Mixed", { device: 2, part: 3, tool: 0 }],
		["Tool", { device: 0, part: 0, tool: 1 }],
		["Solder", { device: 0, part: 0, tool: 0 }],
	]);
});

describe("purchase.get", () => {
	test("returns the purchase with only its own items, in order", async () => {
		const t = convexTest(schema);
		const purchaseId = await t.mutation(api.purchase.create, {
			...purchase,
			groups: [
				{ ...phones, cost: 1000 },
				{ itemType: "part", title: "Screen", quantity: 1, cost: 9000 },
			],
		});
		await t.mutation(api.purchase.create, {
			...purchase,
			groups: [{ ...phones, title: "Other", cost: 10000 }],
		});

		const result = await t.query(api.purchase.get, { purchaseId });
		expect(result?.purchase._id).toBe(purchaseId);
		expect(result?.devices.map((row) => [row.title, row.cost])).toEqual([
			["Pixel 8", 334],
			["Pixel 8", 333],
			["Pixel 8", 333],
		]);
		expect(result?.parts).toMatchObject([{ title: "Screen", cost: 9000 }]);
		expect(result?.tools).toEqual([]);
	});

	test("returns null for a bad, deleted or wrong-table ID", async () => {
		const t = convexTest(schema);
		const purchaseId = await t.mutation(api.purchase.create, {
			...purchase,
			groups: [{ ...phones, cost: 10000 }],
		});
		const { devices } = await allRows(t);
		await t.run((ctx) => ctx.db.delete("purchase", purchaseId));

		for (const id of ["nonsense", purchaseId, devices[0]._id]) {
			expect(
				await t.query(api.purchase.get, { purchaseId: id }),
			).toBeNull();
		}
	});
});
