import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import type { MutationCtx } from "./_generated/server";
import schema from "./schema";

// Each test gets its own empty in-memory database, never the real one.
async function addSampleRows(ctx: MutationCtx) {
	const purchaseId = await ctx.db.insert("purchase", {
		title: "Lot of phones",
		market: "ebay",
		cost: 5000,
		isConsumable: false,
		purchaseDate: "2026-01-15",
	});
	const deviceId = await ctx.db.insert("device", {
		purchaseId,
		type: "phone",
		title: "Pixel 8",
		cost: 5000,
		isAvailable: true,
		isScrap: true,
	});
	const saleId = await ctx.db.insert("sale", {
		market: "ebay",
		fees: 0,
		shippingCost: 0,
	});
	const storageId = await ctx.storage.store(new Blob(["photo"]));
	return { purchaseId, deviceId, saleId, storageId };
}

// For rows TypeScript would reject, to prove the database rejects them too.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

describe("saleItem", () => {
	test("accepts a line with exactly one link", async () => {
		const t = convexTest(schema);
		const row = await t.mutation(async (ctx) => {
			const { saleId, deviceId } = await addSampleRows(ctx);
			await ctx.db.insert("saleItem", { saleId, deviceId, price: 9000 });
			return await ctx.db
				.query("saleItem")
				.withIndex("by_deviceId", (q) => q.eq("deviceId", deviceId))
				.unique();
		});
		expect(row).toMatchObject({ price: 9000 });
	});

	test("rejects a line with no link", async () => {
		const t = convexTest(schema);
		await expect(
			t.mutation(async (ctx) => {
				const { saleId } = await addSampleRows(ctx);
				const row: AnyRow = { saleId, price: 9000 };
				await ctx.db.insert("saleItem", row);
			}),
		).rejects.toThrow(/validator/i);
	});

	test("rejects a line with two links", async () => {
		const t = convexTest(schema);
		await expect(
			t.mutation(async (ctx) => {
				const { saleId, deviceId } = await addSampleRows(ctx);
				const row: AnyRow = {
					saleId,
					deviceId,
					scrapDeviceId: deviceId,
					price: 9000,
					note: "Screen",
				};
				await ctx.db.insert("saleItem", row);
			}),
		).rejects.toThrow(/validator/i);
	});

	test("requires a note on scrap lines", async () => {
		const t = convexTest(schema);
		await expect(
			t.mutation(async (ctx) => {
				const { saleId, deviceId } = await addSampleRows(ctx);
				const row: AnyRow = {
					saleId,
					scrapDeviceId: deviceId,
					price: 2500,
				};
				await ctx.db.insert("saleItem", row);
			}),
		).rejects.toThrow(/validator/i);
	});
});

describe("image", () => {
	test("accepts an image with exactly one link", async () => {
		const t = convexTest(schema);
		await t.mutation(async (ctx) => {
			const { purchaseId, storageId } = await addSampleRows(ctx);
			await ctx.db.insert("image", { storageId, purchaseId });
		});
	});

	test("rejects an image with two links", async () => {
		const t = convexTest(schema);
		await expect(
			t.mutation(async (ctx) => {
				const { purchaseId, deviceId, storageId } =
					await addSampleRows(ctx);
				const row: AnyRow = { storageId, purchaseId, deviceId };
				await ctx.db.insert("image", row);
			}),
		).rejects.toThrow(/validator/i);
	});
});
