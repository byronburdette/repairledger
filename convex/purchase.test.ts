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

// A saved $100 purchase: 2 phones at $30 each, a $25 screen, a $15 heat gun.
async function savedPurchase(t: TestConvex<typeof schema>) {
	const purchaseId = await t.mutation(api.purchase.create, {
		...purchase,
		groups: [
			{ ...phones, quantity: 2, cost: 6000, note: "cracked" },
			{ itemType: "part", title: "Screen", quantity: 1, cost: 2500 },
			{ itemType: "tool", title: "Heat gun", quantity: 1, cost: 1500 },
		],
	});
	const { devices, parts, tools } = await allRows(t);
	const [phone1, phone2] = devices.map((row) => ({
		itemType: "device" as const,
		itemId: row._id,
		deviceType: row.type,
		title: row.title,
		cost: row.cost,
		isScrap: row.isScrap,
		note: row.note,
	}));
	const screen = {
		itemType: "part" as const,
		itemId: parts[0]._id,
		title: "Screen",
		cost: 2500,
	};
	const heatGun = {
		itemType: "tool" as const,
		itemId: tools[0]._id,
		title: "Heat gun",
		cost: 1500,
	};
	const unchanged = {
		...purchase,
		purchaseId,
		items: [phone1, phone2, screen, heatGun],
		removedIds: [],
		groups: [],
	};
	return { purchaseId, phone1, phone2, screen, heatGun, unchanged };
}

describe("purchase.update", () => {
	test("edits the purchase and its items", async () => {
		const t = convexTest(schema);
		const { purchaseId, phone1, phone2, screen, heatGun, unchanged } =
			await savedPurchase(t);
		await t.mutation(api.purchase.update, {
			...unchanged,
			title: "Phones and tools",
			seller: "Sam",
			cost: 11000,
			items: [
				{ ...phone1, cost: 4000, isScrap: true, note: undefined },
				phone2,
				screen,
				{ ...heatGun, note: "Loud" },
			],
		});

		const rows = await allRows(t);
		expect(rows.purchases).toMatchObject([
			{ _id: purchaseId, title: "Phones and tools", seller: "Sam" },
		]);
		expect(rows.purchases[0].updatedTime).toBeTypeOf("number");
		expect(rows.devices[0]).toMatchObject({ cost: 4000, isScrap: true });
		expect(rows.devices[0]).not.toHaveProperty("note");
		expect(rows.devices[0].updatedTime).toBeTypeOf("number");
		expect(rows.tools).toMatchObject([{ note: "Loud" }]);
		// Rows that didn't change aren't marked as updated.
		expect(rows.devices[1]).not.toHaveProperty("updatedTime");
		expect(rows.parts[0]).not.toHaveProperty("updatedTime");
	});

	test("adds and removes items", async () => {
		const t = convexTest(schema);
		const { phone1, phone2, screen, heatGun, unchanged } =
			await savedPurchase(t);
		await t.mutation(api.purchase.update, {
			...unchanged,
			items: [phone1, screen],
			removedIds: [phone2.itemId, heatGun.itemId],
			groups: [
				{ itemType: "part", title: "Battery", quantity: 2, cost: 4500 },
			],
		});
		const rows = await allRows(t);
		expect(rows.devices.map((row) => row._id)).toEqual([phone1.itemId]);
		expect(rows.tools).toEqual([]);
		expect(rows.parts.map((row) => [row.title, row.cost])).toEqual([
			["Screen", 2500],
			["Battery", 2250],
			["Battery", 2250],
		]);
	});

	test("keeps an unavailable item unavailable", async () => {
		const t = convexTest(schema);
		const { phone1, unchanged } = await savedPurchase(t);
		await t.run((ctx) =>
			ctx.db.patch("device", phone1.itemId, { isAvailable: false }),
		);
		await t.mutation(api.purchase.update, {
			...unchanged,
			items: [
				{ ...phone1, title: "Pixel 8 Pro" },
				...unchanged.items.slice(1),
			],
		});
		const { devices } = await allRows(t);
		expect(devices[0]).toMatchObject({
			title: "Pixel 8 Pro",
			isAvailable: false,
		});
	});

	test("switches to consumable and back", async () => {
		const t = convexTest(schema);
		const { unchanged } = await savedPurchase(t);
		await t.mutation(api.purchase.update, {
			...unchanged,
			isConsumable: true,
			items: [],
			removedIds: unchanged.items.map((item) => item.itemId),
		});
		const rows = await allRows(t);
		expect(rows.purchases).toMatchObject([{ isConsumable: true }]);
		expect([...rows.devices, ...rows.parts, ...rows.tools]).toEqual([]);

		await t.mutation(api.purchase.update, {
			...unchanged,
			items: [],
			groups: [{ ...phones, cost: 10000 }],
		});
		expect((await allRows(t)).devices).toHaveLength(3);
	});

	test("rejects bad edits and saves nothing", async () => {
		const t = convexTest(schema);
		const { phone1, phone2, screen, heatGun, unchanged } =
			await savedPurchase(t);
		const other = await t.mutation(api.purchase.create, {
			...purchase,
			groups: [{ ...phones, quantity: 1, cost: 10000 }],
		});
		const before = await allRows(t);

		const rest = [phone2, screen, heatGun];
		const cases: [object, RegExp][] = [
			// The total must stay exact, whichever side changes.
			[{ items: [{ ...phone1, cost: 2999 }, ...rest] }, /\$99\.99/],
			[{ cost: 10001 }, /\$100\.01/],
			[{ items: rest, removedIds: [phone1.itemId] }, /\$70\.00/],
			[
				{
					items: [
						{ ...phone1, cost: -1 },
						{ ...phone2, cost: 6001 },
						screen,
						heatGun,
					],
				},
				/cents/,
			],
			[{ items: [{ ...phone1, title: " " }, ...rest] }, /Item title/],
			[{ items: [], removedIds: [] }, /at least one item/],
			[{ isConsumable: true }, /can't have items/],
			// An item left out without saying it was removed.
			[
				{ items: rest, cost: 7000, title: "Forgot one" },
				/changed somewhere else/,
			],
			// The same item twice.
			[
				{ items: [phone1, phone1, screen, heatGun] },
				/changed somewhere else/,
			],
			// Items of another purchase.
			[{ purchaseId: other }, /changed somewhere else/],
		];
		for (const [changes, message] of cases) {
			await expect(
				t.mutation(api.purchase.update, { ...unchanged, ...changes }),
			).rejects.toThrow(message);
			expect(await allRows(t)).toEqual(before);
		}
	});

	test("won't remove an item that's in use", async () => {
		const t = convexTest(schema);
		const { phone1, phone2, screen, heatGun, unchanged } =
			await savedPurchase(t);
		await t.run(async (ctx) => {
			const repairId = await ctx.db.insert("repair", {
				deviceId: phone1.itemId,
			});
			await ctx.db.insert("repairPart", {
				repairId,
				partId: screen.itemId,
			});
			const saleId = await ctx.db.insert("sale", {
				market: "ebay",
				fees: 0,
				shippingCost: 0,
			});
			await ctx.db.insert("saleItem", {
				saleId,
				price: 1,
				toolId: heatGun.itemId,
			});
			await ctx.db.insert("saleItem", {
				saleId,
				price: 1,
				scrapDeviceId: phone2.itemId,
				note: "Camera",
			});
		});
		const before = await allRows(t);

		for (const [item, message] of [
			[phone1, /it has a repair/],
			[phone2, /parts from it are in a sale/],
			[screen, /used in a repair/],
			[heatGun, /it's in a sale/],
		] as const) {
			await expect(
				t.mutation(api.purchase.update, {
					...unchanged,
					cost: 10000 - item.cost,
					items: unchanged.items.filter((other) => other !== item),
					removedIds: [item.itemId],
				}),
			).rejects.toThrow(message);
		}
		await expect(
			t.mutation(api.purchase.remove, {
				purchaseId: unchanged.purchaseId,
			}),
		).rejects.toThrow(/can't be deleted/);
		expect(await allRows(t)).toEqual(before);
	});

	test("checks repairs and scrap lines before changing isScrap", async () => {
		const t = convexTest(schema);
		const { phone1, phone2, screen, heatGun, unchanged } =
			await savedPurchase(t);
		await t.run(async (ctx) => {
			await ctx.db.insert("repair", { deviceId: phone1.itemId });
			await ctx.db.patch("device", phone2.itemId, { isScrap: true });
			const saleId = await ctx.db.insert("sale", {
				market: "ebay",
				fees: 0,
				shippingCost: 0,
			});
			await ctx.db.insert("saleItem", {
				saleId,
				price: 1,
				scrapDeviceId: phone2.itemId,
				note: "Camera",
			});
		});
		const scrap2 = { ...phone2, isScrap: true };
		const rest = [screen, heatGun];

		await expect(
			t.mutation(api.purchase.update, {
				...unchanged,
				items: [{ ...phone1, isScrap: true }, scrap2, ...rest],
			}),
		).rejects.toThrow(/can't be marked as scrap/);
		await expect(
			t.mutation(api.purchase.update, {
				...unchanged,
				items: [phone1, phone2, ...rest],
			}),
		).rejects.toThrow(/must stay marked as scrap/);
		// Everything else about them can still change.
		await t.mutation(api.purchase.update, {
			...unchanged,
			items: [{ ...phone1, title: "Renamed" }, scrap2, ...rest],
		});
	});
});

describe("purchase.remove", () => {
	test("deletes the purchase with its items, and nothing else", async () => {
		const t = convexTest(schema);
		const other = await t.mutation(api.purchase.create, {
			...purchase,
			groups: [{ ...phones, cost: 10000 }],
		});
		const before = await allRows(t);
		const purchaseId = await t.mutation(api.purchase.create, {
			...purchase,
			groups: [{ ...phones, cost: 10000 }],
		});
		await t.mutation(api.purchase.remove, { purchaseId });
		expect(await allRows(t)).toEqual(before);
		expect(before.purchases[0]._id).toBe(other);
	});

	test("is blocked while the purchase has a receipt", async () => {
		const t = convexTest(schema);
		const { purchaseId } = await savedPurchase(t);
		await t.run(async (ctx) => {
			const storageId = await ctx.storage.store(new Blob(["receipt"]));
			await ctx.db.insert("image", { storageId, purchaseId });
		});
		await expect(
			t.mutation(api.purchase.remove, { purchaseId }),
		).rejects.toThrow(/receipts/);
	});
});
