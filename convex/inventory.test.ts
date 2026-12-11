import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

// An older phone, and a newer purchase of a screen and a heat gun.
async function setup() {
	const t = convexTest(schema);
	const shared = { market: "ebay" as const, isConsumable: false };
	await t.mutation(api.purchase.create, {
		...shared,
		title: "Phone",
		cost: 5000,
		purchaseDate: "2026-11-01",
		groups: [
			{
				itemType: "device",
				deviceType: "phone",
				title: "Pixel 8",
				quantity: 1,
				cost: 5000,
				isScrap: true,
				note: "cracked",
			},
		],
	});
	const newerId = await t.mutation(api.purchase.create, {
		...shared,
		title: "Supplies",
		cost: 3000,
		purchaseDate: "2026-12-01",
		groups: [
			{ itemType: "part", title: "Screen", quantity: 1, cost: 2000 },
			{ itemType: "tool", title: "Heat gun", quantity: 1, cost: 1000 },
		],
	});
	const rows = await t.query(api.inventory.listAvailable);
	const find = (title: string) => {
		const row = rows.find((item) => item.title === title)!;
		// The cast keeps the type and ID paired, as in the rows themselves.
		return { itemType: row.itemType, itemId: row.itemId } as Parameters<
			typeof dispose
		>[0];
	};
	const dispose = (
		item: (typeof api.inventory.dispose)["_args"]["item"],
		disposeDate = "2026-12-05",
	) => t.mutation(api.inventory.dispose, { item, disposeDate });
	const titles = async () => ({
		available: (await t.query(api.inventory.listAvailable)).map(
			(row) => row.title,
		),
		disposed: (await t.query(api.inventory.listDisposed)).map(
			(row) => row.title,
		),
	});
	return { t, rows, newerId, dispose, titles, find };
}

test("lists available items with their purchase, newest first", async () => {
	const { t, rows, newerId, find } = await setup();
	expect(rows).toMatchObject([
		{
			itemType: "part",
			title: "Screen",
			cost: 2000,
			purchase: { _id: newerId, title: "Supplies" },
		},
		{ itemType: "tool", title: "Heat gun" },
		{
			itemType: "device",
			title: "Pixel 8",
			deviceType: "phone",
			isScrap: true,
			note: "cracked",
			purchase: { title: "Phone", purchaseDate: "2026-11-01" },
		},
	]);

	// An item in a repair or sale is unavailable, but not disposed of.
	const screen = find("Screen");
	await t.run((ctx) => ctx.db.patch(screen.itemId, { isAvailable: false }));
	expect(await t.query(api.inventory.listAvailable)).toHaveLength(2);
	expect(await t.query(api.inventory.listDisposed)).toEqual([]);
});

describe("dispose and undoDispose", () => {
	test("move each kind of item out of inventory and back", async () => {
		const { t, dispose, titles, find } = await setup();
		const all = ["Screen", "Heat gun", "Pixel 8"];
		for (const title of all) {
			const item = find(title);
			await dispose(item);
			expect(await titles()).toEqual({
				available: all.filter((other) => other !== title),
				disposed: [title],
			});
			const row = await t.run((ctx) => ctx.db.get(item.itemId));
			expect(row).toMatchObject({
				isAvailable: false,
				disposeDate: "2026-12-05",
				updatedTime: expect.any(Number),
			});

			await t.mutation(api.inventory.undoDispose, { item });
			expect(await titles()).toEqual({ available: all, disposed: [] });
			expect(
				await t.run((ctx) => ctx.db.get(item.itemId)),
			).not.toHaveProperty("disposeDate");
		}
	});

	test("reject bad dates and items that aren't available", async () => {
		const { t, dispose, titles, find } = await setup();
		const screen = find("Screen");
		await expect(dispose(screen, "2026-02-30")).rejects.toThrow(/valid/);
		await expect(dispose(screen, "2026-11-30")).rejects.toThrow(/before/);
		await expect(
			t.mutation(api.inventory.undoDispose, { item: screen }),
		).rejects.toThrow(/isn't disposed/);

		// The purchase day itself is fine, but only once.
		await dispose(screen, "2026-12-01");
		await expect(dispose(screen)).rejects.toThrow(/already/);

		const phone = find("Pixel 8");
		await t.run((ctx) =>
			ctx.db.patch(phone.itemId, { isAvailable: false }),
		);
		await expect(dispose(phone)).rejects.toThrow(/repair or sale/);
		expect((await titles()).disposed).toEqual(["Screen"]);
	});

	test("the purchase date can't move past a dispose date", async () => {
		const { t, dispose, newerId, find } = await setup();
		await dispose(find("Screen"));
		const { purchase, parts, tools } = (await t.query(api.purchase.get, {
			purchaseId: newerId,
		}))!;
		const screen = {
			itemType: "part" as const,
			itemId: parts[0]._id,
			title: "Screen",
			cost: 2000,
		};
		const heatGun = {
			itemType: "tool" as const,
			itemId: tools[0]._id,
			title: "Heat gun",
			cost: 1000,
		};
		const save = (purchaseDate: string) =>
			t.mutation(api.purchase.update, {
				title: purchase.title,
				market: purchase.market,
				cost: purchase.cost,
				isConsumable: false,
				purchaseId: newerId,
				purchaseDate,
				items: [screen, heatGun],
				removedIds: [],
				groups: [],
			});
		await expect(save("2026-12-06")).rejects.toThrow(/"Screen"/);
		await save("2026-12-05");
	});
});
