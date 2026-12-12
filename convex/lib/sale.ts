import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { splitByPrice } from "./money";

// Lookups shared by sales, inventory and purchases.

/** The sale lines that sell an item, directly or as part of a repair. */
export async function saleLinesOf(
	ctx: QueryCtx,
	item:
		| { itemType: "device"; itemId: Id<"device"> }
		| { itemType: "part"; itemId: Id<"part"> }
		| { itemType: "tool"; itemId: Id<"tool"> },
): Promise<Doc<"saleItem">[]> {
	const lines = ctx.db.query("saleItem");
	switch (item.itemType) {
		case "device": {
			const direct = await lines
				.withIndex("by_deviceId", (q) => q.eq("deviceId", item.itemId))
				.collect();
			const scrap = await lines
				.withIndex("by_scrapDeviceId", (q) =>
					q.eq("scrapDeviceId", item.itemId),
				)
				.collect();
			const repair = await ctx.db
				.query("repair")
				.withIndex("by_deviceId", (q) => q.eq("deviceId", item.itemId))
				.first();
			const viaRepair = repair ? await repairLines(ctx, repair._id) : [];
			return [...direct, ...scrap, ...viaRepair];
		}
		case "part": {
			const direct = await lines
				.withIndex("by_partId", (q) => q.eq("partId", item.itemId))
				.collect();
			const repairPart = await ctx.db
				.query("repairPart")
				.withIndex("by_partId", (q) => q.eq("partId", item.itemId))
				.first();
			const viaRepair = repairPart
				? await repairLines(ctx, repairPart.repairId)
				: [];
			return [...direct, ...viaRepair];
		}
		case "tool":
			return await lines
				.withIndex("by_toolId", (q) => q.eq("toolId", item.itemId))
				.collect();
	}
}

export function repairLines(ctx: QueryCtx, repairId: Id<"repair">) {
	return ctx.db
		.query("saleItem")
		.withIndex("by_repairId", (q) => q.eq("repairId", repairId))
		.collect();
}

/** The earliest date an item was sold on, if it has been. */
export async function firstSaleDate(
	ctx: QueryCtx,
	lines: Doc<"saleItem">[],
): Promise<string | undefined> {
	let first: string | undefined;
	for (const line of lines) {
		const sale = await ctx.db.get("sale", line.saleId);
		const date = sale?.saleDate;
		if (date && (!first || date < first)) first = date;
	}
	return first;
}

/** Each line's share of a sale's fees and shipping, in line order. */
export function costShares(
	sale: { fees: number; shippingCost: number },
	prices: number[],
): number[] {
	const fees = splitByPrice(sale.fees, prices);
	const shipping = splitByPrice(sale.shippingCost, prices);
	return prices.map((_, i) => fees[i] + shipping[i]);
}

/**
 * Each line's share of its sale's fees and shipping, by line ID. `lines`
 * must be all of the sale's lines in the order they were added.
 */
export function lineShares(
	sale: { fees: number; shippingCost: number },
	lines: Doc<"saleItem">[],
): Map<Id<"saleItem">, number> {
	const shares = costShares(
		sale,
		lines.map((line) => line.price),
	);
	return new Map(lines.map((line, index) => [line._id, shares[index]]));
}

/** A sale's lines in the order they were added. */
export function linesOfSale(ctx: QueryCtx, saleId: Id<"sale">) {
	return ctx.db
		.query("saleItem")
		.withIndex("by_saleId", (q) => q.eq("saleId", saleId))
		.collect();
}

/** Which kind of line this is, and the ID it links to. */
export function lineLink(line: Doc<"saleItem">) {
	if ("repairId" in line) {
		return { lineType: "repair" as const, itemId: line.repairId };
	}
	if ("deviceId" in line) {
		return { lineType: "device" as const, itemId: line.deviceId };
	}
	if ("partId" in line) {
		return { lineType: "part" as const, itemId: line.partId };
	}
	if ("toolId" in line) {
		return { lineType: "tool" as const, itemId: line.toolId };
	}
	return { lineType: "scrap" as const, itemId: line.scrapDeviceId };
}
