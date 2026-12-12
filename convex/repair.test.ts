import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

// Two $30 phones (one scrap) and two $5 screens.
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
		cost: 7000,
		isConsumable: false,
		purchaseDate: "2026-12-01",
		groups: [
			{ ...phone, title: "Pixel 8", isScrap: false },
			{ ...phone, title: "Broken Pixel", isScrap: true },
			{ itemType: "part", title: "Screen", quantity: 2, cost: 1000 },
		],
	});
	const load = async () => (await t.query(api.purchase.get, { purchaseId }))!;
	const { devices, parts } = await load();
	const [pixel, scrap] = devices;
	const [screen1, screen2] = parts;
	const available = async () =>
		(await t.query(api.inventory.listAvailable)).map((row) => row.title);
	const start = () => t.mutation(api.repair.create, { deviceId: pixel._id });
	return { t, load, pixel, scrap, screen1, screen2, available, start };
}

test("a repair takes its device and parts, and gives them back", async () => {
	const { t, load, screen1, screen2, available, start } = await setup();
	const repairId = await start();
	expect(await available()).toEqual(["Broken Pixel", "Screen", "Screen"]);

	await t.mutation(api.repair.addPart, { repairId, partId: screen1._id });
	await t.mutation(api.repair.addPart, { repairId, partId: screen2._id });
	expect(await available()).toEqual(["Broken Pixel"]);
	expect(await t.query(api.inventory.listInRepair)).toMatchObject([
		{ title: "Pixel 8", itemType: "device", repairId },
		{ title: "Screen", itemType: "part", repairId },
		{ title: "Screen", itemType: "part", repairId },
	]);

	const loaded = await t.query(api.repair.get, { repairId });
	expect(loaded).toMatchObject({
		device: { title: "Pixel 8" },
		devicePurchase: { title: "Lot" },
		parts: [
			{ title: "Screen", cost: 500, purchase: { title: "Lot" } },
			{ title: "Screen", cost: 500 },
		],
		cost: 4000,
	});
	expect(await t.query(api.repair.list)).toEqual([
		{
			_id: repairId,
			title: "Pixel 8",
			deviceType: "phone",
			partCount: 2,
			cost: 4000,
			status: "pending",
			sale: null,
			profit: undefined,
		},
	]);

	// The purchase page links to the repair that each item is in.
	const { devices, parts } = await load();
	expect(devices.map((row) => row.repairId)).toEqual([repairId, undefined]);
	expect(parts.map((row) => row.repairId)).toEqual([repairId, repairId]);

	await t.mutation(api.repair.removePart, {
		repairPartId: loaded!.parts[0].repairPartId,
	});
	expect(await available()).toEqual(["Broken Pixel", "Screen"]);
	expect(await t.query(api.repair.get, { repairId })).toMatchObject({
		cost: 3500,
	});

	await t.mutation(api.repair.remove, { repairId });
	expect(await available()).toEqual([
		"Pixel 8",
		"Broken Pixel",
		"Screen",
		"Screen",
	]);
	expect(await t.query(api.repair.get, { repairId })).toBeNull();
	expect(await t.run((ctx) => ctx.db.query("repairPart").collect())).toEqual(
		[],
	);
	expect(await t.query(api.inventory.listInRepair)).toEqual([]);
	// And the device can be repaired again.
	await start();
});

test("only an available device that isn't scrap can be repaired", async () => {
	const { t, scrap, screen1, screen2, available, start } = await setup();
	await expect(
		t.mutation(api.repair.create, { deviceId: scrap._id }),
	).rejects.toThrow(/scrap/);
	await start();
	await expect(start()).rejects.toThrow(/isn't available/);
	expect(await t.query(api.repair.list)).toHaveLength(1);
	expect(await available()).toContain("Broken Pixel");

	// A part in a repair, or a device under repair, can't be disposed of.
	const repairId = (await t.query(api.repair.list))[0]._id;
	await t.mutation(api.repair.addPart, { repairId, partId: screen1._id });
	// A disposed item is unavailable too, but isn't in a repair.
	await t.mutation(api.inventory.dispose, {
		item: { itemType: "part", itemId: screen2._id },
		disposeDate: "2026-12-05",
	});
	expect(
		(await t.query(api.inventory.listInRepair)).map((row) => row.title),
	).toEqual(["Pixel 8", "Screen"]);
	await expect(
		t.mutation(api.inventory.dispose, {
			item: { itemType: "part", itemId: screen1._id },
			disposeDate: "2026-12-05",
		}),
	).rejects.toThrow(/repair or sale/);
});

test("a part can be in only one repair", async () => {
	const { t, screen1, screen2, start } = await setup();
	const repairId = await start();
	const add = (partId: typeof screen1._id) =>
		t.mutation(api.repair.addPart, { repairId, partId });

	await add(screen1._id);
	await expect(add(screen1._id)).rejects.toThrow(/isn't available/);
	await t.mutation(api.inventory.dispose, {
		item: { itemType: "part", itemId: screen2._id },
		disposeDate: "2026-12-05",
	});
	await expect(add(screen2._id)).rejects.toThrow(/isn't available/);
	expect((await t.query(api.repair.get, { repairId }))!.parts).toHaveLength(
		1,
	);
});

test("a repair with photos or in a sale can't be deleted", async () => {
	const { t, screen1, available, start } = await setup();
	const repairId = await start();
	await t.mutation(api.repair.addPart, { repairId, partId: screen1._id });
	const remove = () => t.mutation(api.repair.remove, { repairId });

	const imageId = await t.mutation(api.image.add, {
		owner: { repairId },
		type: "image/png",
		bytes: new Uint8Array([1]).buffer,
	});
	await expect(remove()).rejects.toThrow(/photos/);
	await t.mutation(api.image.remove, { imageId });

	const saleItemId = await t.run(async (ctx) => {
		const saleId = await ctx.db.insert("sale", {
			market: "ebay",
			fees: 0,
			shippingCost: 0,
		});
		return ctx.db.insert("saleItem", { saleId, price: 1, repairId });
	});
	await expect(remove()).rejects.toThrow(/in a sale/);
	expect(await available()).toEqual(["Broken Pixel", "Screen"]);
	await t.run((ctx) => ctx.db.delete("saleItem", saleItemId));
	await remove();
});

test("edits the note, and returns null for a bad ID", async () => {
	const { t, pixel, start } = await setup();
	const repairId = await start();
	const read = async () =>
		(await t.query(api.repair.get, { repairId }))!.repair;
	await t.mutation(api.repair.setNote, { repairId, note: " New screen\n" });
	expect(await read()).toMatchObject({
		note: "New screen",
		updatedTime: expect.any(Number),
	});
	await t.mutation(api.repair.setNote, { repairId, note: "" });
	expect(await read()).not.toHaveProperty("note");

	for (const id of ["nonsense", pixel._id]) {
		expect(await t.query(api.repair.get, { repairId: id })).toBeNull();
	}
});
