import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

// Convex lets you delete a row that others still point to. SQL would stop you
// with a foreign key (ON DELETE RESTRICT), so here we look for those rows
// ourselves. The check and the delete share a transaction, so nothing can be
// added in between.

export async function assertDeviceUnused(ctx: QueryCtx, device: Doc<"device">) {
	if (await hasRepair(ctx, device)) throw inUse(device, "it has a repair");
	if (await hasScrapLines(ctx, device)) {
		throw inUse(device, "parts from it are in a sale");
	}
	const saleItem = await ctx.db
		.query("saleItem")
		.withIndex("by_deviceId", (q) => q.eq("deviceId", device._id))
		.first();
	if (saleItem) throw inUse(device, "it's in a sale");
	const image = await ctx.db
		.query("image")
		.withIndex("by_deviceId", (q) => q.eq("deviceId", device._id))
		.first();
	if (image) throw inUse(device, "it has photos");
}

export async function assertPartUnused(ctx: QueryCtx, part: Doc<"part">) {
	const repairPart = await ctx.db
		.query("repairPart")
		.withIndex("by_partId", (q) => q.eq("partId", part._id))
		.first();
	if (repairPart) throw inUse(part, "it's used in a repair");
	const saleItem = await ctx.db
		.query("saleItem")
		.withIndex("by_partId", (q) => q.eq("partId", part._id))
		.first();
	if (saleItem) throw inUse(part, "it's in a sale");
}

export async function assertToolUnused(ctx: QueryCtx, tool: Doc<"tool">) {
	const saleItem = await ctx.db
		.query("saleItem")
		.withIndex("by_toolId", (q) => q.eq("toolId", tool._id))
		.first();
	if (saleItem) throw inUse(tool, "it's in a sale");
}

export async function assertRepairUnused(
	ctx: QueryCtx,
	repairId: Id<"repair">,
) {
	const saleItem = await ctx.db
		.query("saleItem")
		.withIndex("by_repairId", (q) => q.eq("repairId", repairId))
		.first();
	if (saleItem) {
		throw new ConvexError("This repair can't be deleted: it's in a sale.");
	}
	const image = await ctx.db
		.query("image")
		.withIndex("by_repairId", (q) => q.eq("repairId", repairId))
		.first();
	if (image) {
		throw new ConvexError("This repair can't be deleted: it has photos.");
	}
}

export async function hasRepair(ctx: QueryCtx, device: Doc<"device">) {
	const repair = await ctx.db
		.query("repair")
		.withIndex("by_deviceId", (q) => q.eq("deviceId", device._id))
		.first();
	return repair !== null;
}

/** True if any part pulled from this device has been listed or sold. */
export async function hasScrapLines(ctx: QueryCtx, device: Doc<"device">) {
	const saleItem = await ctx.db
		.query("saleItem")
		.withIndex("by_scrapDeviceId", (q) => q.eq("scrapDeviceId", device._id))
		.first();
	return saleItem !== null;
}

function inUse(item: { title: string }, reason: string) {
	return new ConvexError(`"${item.title}" can't be deleted: ${reason}.`);
}
