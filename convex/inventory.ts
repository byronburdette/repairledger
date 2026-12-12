import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { getItem, itemRef, patchItem } from "./lib/item";
import { isDate } from "./lib/validate";

// Items that can still be used or sold, newest purchase first.
export const listAvailable = query({
	args: {},
	handler: async (ctx) => {
		const devices = await ctx.db
			.query("device")
			.withIndex("by_isAvailable", (q) => q.eq("isAvailable", true))
			.collect();
		const parts = await ctx.db
			.query("part")
			.withIndex("by_isAvailable", (q) => q.eq("isAvailable", true))
			.collect();
		const tools = await ctx.db
			.query("tool")
			.withIndex("by_isAvailable", (q) => q.eq("isAvailable", true))
			.collect();
		return await toRows(ctx, { devices, parts, tools });
	},
});

// Items that were trashed or donated, newest purchase first.
export const listDisposed = query({
	args: {},
	handler: async (ctx) => {
		// Like WHERE disposeDate IS NOT NULL. A missing field sorts before
		// any text in an index, so this skips the rows without a date.
		const devices = await ctx.db
			.query("device")
			.withIndex("by_disposeDate", (q) => q.gt("disposeDate", ""))
			.collect();
		const parts = await ctx.db
			.query("part")
			.withIndex("by_disposeDate", (q) => q.gt("disposeDate", ""))
			.collect();
		const tools = await ctx.db
			.query("tool")
			.withIndex("by_disposeDate", (q) => q.gt("disposeDate", ""))
			.collect();
		return await toRows(ctx, { devices, parts, tools });
	},
});

// Devices and parts being used in repairs that aren't in a sale yet, each
// with its repair's ID.
export const listInRepair = query({
	args: {},
	handler: async (ctx) => {
		const lines = await ctx.db.query("saleItem").collect();
		const repairsInSales = new Set(
			lines.flatMap((line) =>
				"repairId" in line ? [line.repairId] : [],
			),
		);
		const repairs = (await ctx.db.query("repair").collect()).filter(
			(repair) => !repairsInSales.has(repair._id),
		);
		const repairParts = (await ctx.db.query("repairPart").collect()).filter(
			(row) => !repairsInSales.has(row.repairId),
		);
		const repairIds = new Map<string, Id<"repair">>([
			...repairs.map((row) => [row.deviceId, row._id] as const),
			...repairParts.map((row) => [row.partId, row.repairId] as const),
		]);

		// Items in a repair are never available, so only those are read.
		const devices = await ctx.db
			.query("device")
			.withIndex("by_isAvailable", (q) => q.eq("isAvailable", false))
			.collect();
		const parts = await ctx.db
			.query("part")
			.withIndex("by_isAvailable", (q) => q.eq("isAvailable", false))
			.collect();
		const inRepair = {
			devices: devices.filter((row) => repairIds.has(row._id)),
			parts: parts.filter((row) => repairIds.has(row._id)),
			tools: [],
		};
		return await toRows(ctx, inRepair, repairIds);
	},
});

// Items in sales that haven't sold yet, each with its sale's ID. They're
// still part of inventory until the sale date is set.
export const listListed = query({
	args: {},
	handler: async (ctx) => {
		// Like WHERE saleDate IS NULL, using the index.
		const sales = await ctx.db
			.query("sale")
			.withIndex("by_saleDate", (q) => q.eq("saleDate", undefined))
			.collect();
		const saleIds = new Map<string, Id<"sale">>();
		for (const sale of sales) {
			const lines = await ctx.db
				.query("saleItem")
				.withIndex("by_saleId", (q) => q.eq("saleId", sale._id))
				.collect();
			for (const line of lines) {
				if ("deviceId" in line) saleIds.set(line.deviceId, sale._id);
				if ("partId" in line) saleIds.set(line.partId, sale._id);
				if ("toolId" in line) saleIds.set(line.toolId, sale._id);
				if ("repairId" in line) {
					// A listed repair lists its device and parts too.
					const repair = await ctx.db.get("repair", line.repairId);
					if (repair) saleIds.set(repair.deviceId, sale._id);
					const repairParts = await ctx.db
						.query("repairPart")
						.withIndex("by_repairId", (q) =>
							q.eq("repairId", line.repairId),
						)
						.collect();
					for (const row of repairParts) {
						saleIds.set(row.partId, sale._id);
					}
				}
			}
		}

		// Listed items are never available, so only those are read.
		const devices = await ctx.db
			.query("device")
			.withIndex("by_isAvailable", (q) => q.eq("isAvailable", false))
			.collect();
		const parts = await ctx.db
			.query("part")
			.withIndex("by_isAvailable", (q) => q.eq("isAvailable", false))
			.collect();
		const tools = await ctx.db
			.query("tool")
			.withIndex("by_isAvailable", (q) => q.eq("isAvailable", false))
			.collect();
		const listed = {
			devices: devices.filter((row) => saleIds.has(row._id)),
			parts: parts.filter((row) => saleIds.has(row._id)),
			tools: tools.filter((row) => saleIds.has(row._id)),
		};
		return await toRows(ctx, listed, new Map(), saleIds);
	},
});

// Records that an item was trashed or donated.
export const dispose = mutation({
	args: { item: itemRef, disposeDate: v.string() },
	handler: async (ctx, { item: ref, disposeDate }) => {
		const item = await getItem(ctx, ref);
		if (item.disposeDate) {
			throw new ConvexError(`"${item.title}" is already disposed of.`);
		}
		if (!item.isAvailable) {
			throw new ConvexError(
				`"${item.title}" can't be disposed of while it's in a repair or sale.`,
			);
		}
		if (!isDate(disposeDate)) {
			throw new ConvexError("Dispose date isn't a valid date.");
		}
		const purchase = await ctx.db.get("purchase", item.purchaseId);
		// YYYY-MM-DD text sorts in date order, so it compares directly.
		if (purchase && disposeDate < purchase.purchaseDate) {
			throw new ConvexError(
				"The dispose date can't be before the purchase date.",
			);
		}
		await patchItem(ctx, ref, { isAvailable: false, disposeDate });
	},
});

// Puts a disposed item back in inventory.
export const undoDispose = mutation({
	args: { item: itemRef },
	handler: async (ctx, { item: ref }) => {
		const item = await getItem(ctx, ref);
		if (!item.disposeDate) {
			throw new ConvexError(`"${item.title}" isn't disposed of.`);
		}
		// Only available items can be disposed of, and a disposed one can't be
		// repaired or sold, so nothing else can be using it.
		await patchItem(ctx, ref, {
			isAvailable: true,
			disposeDate: undefined, // removes the field
		});
	},
});

type Items = {
	devices: Doc<"device">[];
	parts: Doc<"part">[];
	tools: Doc<"tool">[];
};

// Combines the three tables into one list, with each item's purchase. In SQL
// this would be a UNION ALL joined to purchase.
async function toRows(
	ctx: QueryCtx,
	{ devices, parts, tools }: Items,
	repairIds = new Map<string, Id<"repair">>(),
	saleIds = new Map<string, Id<"sale">>(),
) {
	const purchases = await ctx.db.query("purchase").collect();
	const images = await ctx.db.query("image").collect();

	const photoCounts = new Map<Id<"device">, number>();
	for (const image of images) {
		if (!("deviceId" in image)) continue;
		const count = photoCounts.get(image.deviceId) ?? 0;
		photoCounts.set(image.deviceId, count + 1);
	}
	const purchaseById = new Map(purchases.map((row) => [row._id, row]));

	function shared(item: Doc<"device"> | Doc<"part"> | Doc<"tool">) {
		const purchase = purchaseById.get(item.purchaseId);
		// Can't happen, since a purchase is only deleted along with its items.
		if (!purchase) throw new Error(`No purchase for item ${item._id}`);
		return {
			title: item.title,
			cost: item.cost,
			disposeDate: item.disposeDate,
			repairId: repairIds.get(item._id),
			saleId: saleIds.get(item._id),
			purchase: {
				_id: purchase._id,
				title: purchase.title,
				purchaseDate: purchase.purchaseDate,
			},
		};
	}

	return [
		...devices.map((device) => ({
			...shared(device),
			itemType: "device" as const,
			itemId: device._id,
			deviceType: device.type,
			isScrap: device.isScrap,
			photoCount: photoCounts.get(device._id) ?? 0,
			note: device.note,
		})),
		...parts.map((part) => ({
			...shared(part),
			itemType: "part" as const,
			itemId: part._id,
		})),
		...tools.map((tool) => ({
			...shared(tool),
			itemType: "tool" as const,
			itemId: tool._id,
			note: tool.note,
		})),
	].sort((a, b) =>
		b.purchase.purchaseDate.localeCompare(a.purchase.purchaseDate),
	);
}
