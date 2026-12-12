import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import { costShares } from "./lib/sale";
import schema from "./schema";

// One purchase on Dec 1 with a phone to repair, a scrap phone, two screens
// and a heat gun. One screen goes into the repair.
async function setup() {
	const t = convexTest(schema);
	const phone = {
		itemType: "device" as const,
		deviceType: "phone" as const,
		quantity: 1,
		cost: 3000,
	};
	const purchaseId = await t.mutation(api.purchase.create, {
		title: "Lot",
		market: "ebay",
		cost: 8000,
		isConsumable: false,
		purchaseDate: "2026-12-01",
		groups: [
			{ ...phone, title: "Pixel 8", isScrap: false },
			{ ...phone, title: "Broken Pixel", isScrap: true },
			{ itemType: "part", title: "Screen", quantity: 2, cost: 1000 },
			{ itemType: "tool", title: "Heat gun", quantity: 1, cost: 1000 },
		],
	});
	const loaded = (await t.query(api.purchase.get, { purchaseId }))!;
	const [pixel, scrap] = loaded.devices;
	const [screen1, screen2] = loaded.parts;
	const [heatGun] = loaded.tools;
	const repairId = await t.mutation(api.repair.create, {
		deviceId: pixel._id,
	});
	await t.mutation(api.repair.addPart, { repairId, partId: screen1._id });

	const sale = {
		market: "ebay" as const,
		fees: 0,
		shippingCost: 0,
		lines: [],
	};
	const lines = {
		repair: { lineType: "repair" as const, repairId, price: 20000 },
		scrap: {
			lineType: "scrap" as const,
			scrapDeviceId: scrap._id,
			price: 1500,
			note: "Camera",
		},
		scrapWhole: {
			lineType: "device" as const,
			deviceId: scrap._id,
			price: 500,
		},
		screen: { lineType: "part" as const, partId: screen2._id, price: 800 },
		heatGun: { lineType: "tool" as const, toolId: heatGun._id, price: 900 },
	};
	const create = (changes: object) =>
		t.mutation(api.sale.create, { ...sale, ...changes });
	const rows = () =>
		t.run(async (ctx) => ({
			sales: await ctx.db.query("sale").collect(),
			lines: await ctx.db.query("saleItem").collect(),
			devices: await ctx.db.query("device").collect(),
			parts: await ctx.db.query("part").collect(),
			tools: await ctx.db.query("tool").collect(),
		}));
	const titles = async (
		list:
			| typeof api.inventory.listAvailable
			| typeof api.inventory.listInRepair
			| typeof api.inventory.listListed,
	) => (await t.query(list)).map((row) => row.title);
	return {
		t,
		purchaseId,
		scrap,
		screen2,
		repairId,
		lines,
		create,
		rows,
		titles,
	};
}

describe("sale.create", () => {
	test("saves every kind of line and takes items out of the pickers", async () => {
		const { t, scrap, repairId, lines, create, titles } = await setup();
		const saleId = await create({
			customer: " Sam ",
			fees: 300,
			shippingCost: 500,
			lines: [
				{ ...lines.repair, note: " boxed " },
				lines.scrap,
				lines.screen,
				lines.heatGun,
			],
		});

		const sale = await t.run((ctx) => ctx.db.get("sale", saleId));
		expect(sale).toMatchObject({ customer: "Sam", fees: 300 });
		expect(sale).not.toHaveProperty("saleDate");
		const saved = await t.run((ctx) =>
			ctx.db
				.query("saleItem")
				.withIndex("by_saleId", (q) => q.eq("saleId", saleId))
				.collect(),
		);
		// In the order they were entered.
		expect(saved).toMatchObject([
			{ repairId, price: 20000, note: "boxed" },
			{ scrapDeviceId: scrap._id, note: "Camera" },
			{ partId: lines.screen.partId },
			{ toolId: lines.heatGun.toolId },
		]);

		// The scrap device stays available, and can still have scrap lines.
		expect(await titles(api.inventory.listAvailable)).toEqual([
			"Broken Pixel",
		]);
		const options = await t.query(api.sale.options);
		expect(options.repairs).toEqual([]);
		expect(options.scrapDevices).toMatchObject([
			{ deviceId: scrap._id, latestPurchaseDate: "2026-12-01" },
		]);

		// Listed items are still in inventory, under Listed.
		expect(await titles(api.inventory.listInRepair)).toEqual([]);
		expect(await titles(api.inventory.listListed)).toEqual([
			"Pixel 8",
			"Screen",
			"Screen",
			"Heat gun",
		]);
		const listed = await t.query(api.inventory.listListed);
		expect(listed.every((row) => row.saleId === saleId)).toBe(true);

		expect(await t.query(api.sale.list)).toMatchObject([
			{ _id: saleId, lineCount: 4, total: 23200 },
		]);
	});

	test("a scrap device can be sold in parts, then whole", async () => {
		const { t, lines, create, titles } = await setup();
		await create({ lines: [lines.scrap] });
		await create({ lines: [{ ...lines.scrap, note: "Battery" }] });
		await create({ lines: [lines.scrapWhole] });
		expect(await titles(api.inventory.listAvailable)).not.toContain(
			"Broken Pixel",
		);
		expect((await t.query(api.sale.options)).scrapDevices).toEqual([]);
		await expect(create({ lines: [lines.scrap] })).rejects.toThrow(
			/already sold whole/,
		);
	});

	test("a scrap device can be sold in parts and whole in one sale", async () => {
		const { lines, create } = await setup();
		await create({ lines: [lines.scrapWhole, lines.scrap] });
	});

	test("a disposed scrap device still accepts scrap lines", async () => {
		const { t, scrap, lines, create } = await setup();
		await t.mutation(api.inventory.dispose, {
			item: { itemType: "device", itemId: scrap._id },
			disposeDate: "2026-12-05",
		});
		await create({ lines: [lines.scrap] });
		await expect(create({ lines: [lines.scrapWhole] })).rejects.toThrow(
			/isn't available/,
		);
	});

	test("checks dates, and the purchase date can't move past a sale", async () => {
		const { t, purchaseId, lines, create } = await setup();
		await expect(
			create({ saleDate: "2026-11-30", lines: [lines.heatGun] }),
		).rejects.toThrow(/before "Heat gun" was bought/);
		await expect(
			create({ saleDate: "2026-11-30", lines: [lines.repair] }),
		).rejects.toThrow(/before "Pixel 8" was bought/);
		await expect(
			create({ saleDate: "2026-02-30", lines: [lines.heatGun] }),
		).rejects.toThrow(/valid date/);

		await create({ saleDate: "2026-12-05", lines: [lines.scrap] });
		await create({ lines: [lines.heatGun] }); // listed, no date

		const loaded = (await t.query(api.purchase.get, { purchaseId }))!;
		const { title, market, cost, isConsumable } = loaded.purchase;
		const purchase = { title, market, cost, isConsumable };
		const items = [
			...loaded.devices.map((row) => ({
				itemType: "device" as const,
				itemId: row._id,
				title: row.title,
				cost: row.cost,
				deviceType: row.type,
				isScrap: row.isScrap,
			})),
			...loaded.parts.map((row) => ({
				itemType: "part" as const,
				itemId: row._id,
				title: row.title,
				cost: row.cost,
			})),
			...loaded.tools.map((row) => ({
				itemType: "tool" as const,
				itemId: row._id,
				title: row.title,
				cost: row.cost,
			})),
		];
		const move = (purchaseDate: string) =>
			t.mutation(api.purchase.update, {
				...purchase,
				purchaseId,
				purchaseDate,
				items,
				removedIds: [],
				groups: [],
			});
		await expect(move("2026-12-06")).rejects.toThrow(
			/after "Broken Pixel" was sold \(2026-12-05\)/,
		);
		await move("2026-12-05");
	});

	test("rejects bad sales and saves nothing", async () => {
		const { lines, create, rows } = await setup();
		await create({ lines: [lines.heatGun] });
		const before = await rows();

		for (const [changes, message] of [
			[{ lines: [] }, /at least one item/],
			[{ lines: [lines.heatGun] }, /"Heat gun" isn't available/],
			[
				{ lines: [lines.screen, lines.screen] },
				/"Screen" isn't available/,
			],
			[{ lines: [lines.repair, lines.repair] }, /already in a sale/],
			[{ lines: [{ ...lines.scrap, note: " " }] }, /part's name/],
			[{ lines: [{ ...lines.screen, price: -1 }] }, /cents/],
			[{ fees: 1.5, lines: [lines.screen] }, /cents/],
			[
				{
					lines: [
						{
							lineType: "scrap",
							scrapDeviceId: lines.repair.repairId,
							price: 1,
							note: "x",
						},
					],
				},
				/./,
			],
		] as const) {
			await expect(create(changes)).rejects.toThrow(message);
			expect(await rows()).toEqual(before);
		}
	});

	test("only a device marked as scrap can have scrap lines", async () => {
		const { t, create, lines } = await setup();
		const pixelId = (await t.run((ctx) => ctx.db.query("device").first()))!
			._id;
		await expect(
			create({ lines: [{ ...lines.scrap, scrapDeviceId: pixelId }] }),
		).rejects.toThrow(/isn't marked as scrap/);
	});
});

test("sale.list shows listed sales first, then the newest sold", async () => {
	const { t, lines, create } = await setup();
	const old = await create({ saleDate: "2026-12-02", lines: [lines.scrap] });
	const listed = await create({ lines: [lines.screen] });
	const recent = await create({
		saleDate: "2026-12-09",
		lines: [lines.heatGun],
	});
	const list = await t.query(api.sale.list);
	expect(list.map((sale) => sale._id)).toEqual([listed, recent, old]);
});

describe("sale.get, update, markSold and remove", () => {
	test("get returns the lines in order with their costs", async () => {
		const { t, lines, create } = await setup();
		const saleId = await create({ lines: [lines.repair, lines.scrap] });
		const loaded = (await t.query(api.sale.get, { saleId }))!;
		expect(loaded.lines.map((line) => [line.title, line.cost])).toEqual([
			["Pixel 8", 3500],
			["Broken Pixel", 3000],
		]);
		expect(loaded.lines[0].latestPurchaseDate).toBe("2026-12-01");
		expect(await t.query(api.sale.get, { saleId: "nope" })).toBeNull();
		const list = await t.query(api.sale.list);
		expect(list[0].lines.map((line) => line.title)).toEqual([
			"Pixel 8",
			"Broken Pixel",
		]);
	});

	test("list a repair, mark it sold, then delete the sale", async () => {
		const { t, lines, create, rows, titles } = await setup();
		const saleId = await create({ lines: [lines.repair, lines.screen] });
		await expect(
			t.mutation(api.sale.markSold, { saleId, saleDate: "2026-11-30" }),
		).rejects.toThrow(/before "Pixel 8" was bought/);
		await t.mutation(api.sale.markSold, { saleId, saleDate: "2026-12-05" });
		expect((await rows()).sales[0].saleDate).toBe("2026-12-05");

		await t.mutation(api.sale.remove, { saleId });
		const after = await rows();
		expect(after.sales).toEqual([]);
		expect(after.lines).toEqual([]);
		expect(await titles(api.inventory.listInRepair)).toContain("Pixel 8");
		expect(await titles(api.inventory.listAvailable)).toContain("Screen");
	});

	test("repairs and purchases show the sale they're in", async () => {
		const { t, purchaseId, screen2, repairId, lines, create } =
			await setup();
		const saleId = await create({ lines: [lines.repair, lines.heatGun] });
		const status = async () => (await t.query(api.repair.list))[0].status;
		expect(await status()).toBe("listed");
		await t.mutation(api.sale.markSold, { saleId, saleDate: "2026-12-05" });
		expect(await status()).toBe("sold");
		expect(
			(await t.query(api.repair.get, { repairId }))!.sale,
		).toMatchObject({ _id: saleId, saleDate: "2026-12-05" });

		const loaded = (await t.query(api.purchase.get, { purchaseId }))!;
		expect(loaded.tools[0].sale).toEqual({
			_id: saleId,
			saleDate: "2026-12-05",
		});
		expect(loaded.devices[0].sale).toBeUndefined(); // sold via the repair

		// A sold repair still takes parts, but not ones bought after it sold.
		await t.mutation(api.repair.addPart, {
			repairId,
			partId: screen2._id,
		});
		const later = await t.mutation(api.purchase.create, {
			title: "Late screen",
			market: "ebay",
			cost: 100,
			isConsumable: false,
			purchaseDate: "2026-12-06",
			groups: [
				{ itemType: "part", title: "Screen", quantity: 1, cost: 100 },
			],
		});
		const latePart = (await t.query(api.purchase.get, {
			purchaseId: later,
		}))!.parts[0];
		await expect(
			t.mutation(api.repair.addPart, { repairId, partId: latePart._id }),
		).rejects.toThrow(/bought after this repair sold/);
	});

	test("update keeps, changes, removes and adds lines", async () => {
		const { t, lines, create, rows, titles } = await setup();
		const saleId = await create({ lines: [lines.screen, lines.scrap] });
		const [screenLine, scrapLine] = (await t.query(api.sale.get, {
			saleId,
		}))!.lines;
		const update = {
			saleId,
			market: "local" as const,
			customer: "Ann",
			fees: 100,
			shippingCost: 0,
			saleDate: "2026-12-03",
		};
		await t.mutation(api.sale.update, {
			...update,
			kept: [
				{ saleItemId: scrapLine.saleItemId, price: 1700, note: "Lens" },
			],
			removedIds: [screenLine.saleItemId],
			lines: [lines.heatGun],
		});
		const after = await rows();
		expect(after.sales[0]).toMatchObject({ market: "local", fees: 100 });
		expect(after.lines.map((line) => [line.price, line.note])).toEqual([
			[1700, "Lens"],
			[900, undefined],
		]);
		expect(await titles(api.inventory.listAvailable)).toContain("Screen");
		expect(await titles(api.inventory.listAvailable)).not.toContain(
			"Heat gun",
		);

		// A line that isn't kept or removed was added somewhere else.
		await expect(
			t.mutation(api.sale.update, {
				...update,
				kept: [],
				removedIds: [],
				lines: [lines.screen],
			}),
		).rejects.toThrow(/changed somewhere else/);
		// Dates are checked against kept lines too.
		await expect(
			t.mutation(api.sale.update, {
				...update,
				saleDate: "2026-11-01",
				kept: (await rows()).lines.map((line) => ({
					saleItemId: line._id,
					price: line.price,
					note: line.note,
				})),
				removedIds: [],
				lines: [],
			}),
		).rejects.toThrow(/can't be before/);
	});
});

test("repair profit, worked out by hand", async () => {
	const { t, repairId, lines, create } = await setup();
	// Repair cost: Pixel $30 + one screen $5 = $35.
	// Sale: repair $200 + heat gun $50, fees $25 and shipping $5.
	// The repair's share of $30 is 200/250 of it = $24.
	// Profit = 200 − 24 − 35 = $141.
	const saleId = await create({
		fees: 2500,
		shippingCost: 500,
		lines: [lines.repair, { ...lines.heatGun, price: 5000 }],
	});
	const expected = {
		status: "listed",
		sale: { _id: saleId, price: 20000, share: 2400 },
		profit: 14100,
	};
	expect(await t.query(api.repair.get, { repairId })).toMatchObject(expected);
	expect((await t.query(api.repair.list))[0]).toMatchObject(expected);
	await t.mutation(api.sale.markSold, { saleId, saleDate: "2026-12-05" });
	expect((await t.query(api.repair.list))[0]).toMatchObject({
		status: "sold",
		profit: 14100,
	});
});

test("costShares splits fees and shipping by price", () => {
	expect(costShares({ fees: 300, shippingCost: 100 }, [2000, 1000])).toEqual([
		200 + 67,
		100 + 33,
	]);
	expect(costShares({ fees: 1, shippingCost: 0 }, [0, 0, 0])).toEqual([
		1, 0, 0,
	]);
});
