import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const bytes = new TextEncoder().encode("not really a photo").buffer;
const type = "image/png";

async function setup() {
	const t = convexTest(schema);
	const purchaseId = await t.mutation(api.purchase.create, {
		title: "Phones",
		market: "ebay",
		cost: 100,
		isConsumable: false,
		purchaseDate: "2026-12-01",
		groups: [
			{
				itemType: "device",
				deviceType: "phone",
				title: "Pixel 8",
				quantity: 2,
				cost: 100,
				isScrap: false,
			},
		],
	});
	const { devices } = (await t.query(api.purchase.get, { purchaseId }))!;
	const [device1, device2] = devices.map((row) => ({ deviceId: row._id }));
	const counts = () =>
		t.run(async (ctx) => ({
			rows: (await ctx.db.query("image").collect()).length,
			files: (await ctx.db.system.query("_storage").collect()).length,
		}));
	return { t, purchaseId, device1, device2, counts };
}

test("saves and lists images for their own owner", async () => {
	const { t, purchaseId, device1, device2, counts } = await setup();
	const first = await t.mutation(api.image.add, {
		owner: device1,
		type,
		bytes,
	});
	const second = await t.mutation(api.image.add, {
		owner: device1,
		type,
		bytes,
	});
	const receipt = await t.mutation(api.image.add, {
		owner: { purchaseId },
		type,
		bytes,
	});
	expect(await counts()).toEqual({ rows: 3, files: 3 });

	const list = await t.query(api.image.list, { owner: device1 });
	expect(list.map((image) => image._id)).toEqual([first, second]);
	expect(list[0].url).toMatch(/^https:/);
	expect(await t.query(api.image.list, { owner: device2 })).toEqual([]);
	expect(
		await t.query(api.image.list, { owner: { purchaseId } }),
	).toMatchObject([{ _id: receipt }]);

	// The counts shown beside devices don't include receipts.
	const loaded = await t.query(api.purchase.get, { purchaseId });
	expect(loaded!.devices.map((row) => row.photoCount)).toEqual([2, 0]);
	const inventory = await t.query(api.inventory.listAvailable);
	expect(inventory).toMatchObject([{ photoCount: 2 }, { photoCount: 0 }]);
});

test("edits and clears a note", async () => {
	const { t, device1 } = await setup();
	const imageId = await t.mutation(api.image.add, {
		owner: device1,
		type,
		bytes,
	});
	await t.mutation(api.image.setNote, { imageId, note: " Front " });
	const read = () => t.run((ctx) => ctx.db.get("image", imageId));
	expect(await read()).toMatchObject({ note: "Front" });
	await t.mutation(api.image.setNote, { imageId, note: " " });
	expect(await read()).not.toHaveProperty("note");
});

test("deleting an image deletes its file and unblocks the purchase", async () => {
	const { t, purchaseId, device1, counts } = await setup();
	const photo = await t.mutation(api.image.add, {
		owner: device1,
		type,
		bytes,
	});
	const receipt = await t.mutation(api.image.add, {
		owner: { purchaseId },
		type,
		bytes,
	});
	const removePurchase = () =>
		t.mutation(api.purchase.remove, { purchaseId });

	await expect(removePurchase()).rejects.toThrow(/receipts/);
	await t.mutation(api.image.remove, { imageId: receipt });
	await expect(removePurchase()).rejects.toThrow(/photos/);
	await t.mutation(api.image.remove, { imageId: photo });
	expect(await counts()).toEqual({ rows: 0, files: 0 });
	await removePurchase();
});

test("rejects bad files and missing owners, and keeps no file", async () => {
	const { t, purchaseId, device1, counts } = await setup();
	const add = (changes: object) =>
		t.mutation(api.image.add, { owner: device1, type, bytes, ...changes });

	await expect(add({ type: "image/svg+xml" })).rejects.toThrow(/JPEG/);
	await expect(add({ type: "application/pdf" })).rejects.toThrow(/JPEG/);
	await expect(add({ bytes: new ArrayBuffer(0) })).rejects.toThrow(/empty/);
	await expect(
		add({ bytes: new ArrayBuffer(10 * 1024 * 1024 + 1) }),
	).rejects.toThrow(/10 MB/);

	await t.mutation(api.purchase.remove, { purchaseId });
	await expect(add({})).rejects.toThrow(/deleted/);
	await expect(add({ owner: { purchaseId } })).rejects.toThrow(/deleted/);
	expect(await counts()).toEqual({ rows: 0, files: 0 });
});
