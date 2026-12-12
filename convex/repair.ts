import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { assertRepairUnused } from "./lib/dependents";
import { getItem, patchItem } from "./lib/item";
import { countPhotos } from "./lib/photos";
import { repairCost, repairProfit } from "./lib/repair";
import { lineShares, linesOfSale, repairLines } from "./lib/sale";
import { optionalText } from "./lib/validate";

// Every repair with its device, number of parts and cost, newest first.
export const list = query({
	args: {},
	handler: async (ctx) => {
		const repairs = await ctx.db.query("repair").order("desc").collect();
		const repairParts = await ctx.db.query("repairPart").collect();
		const devices = await ctx.db.query("device").collect();
		const parts = await ctx.db.query("part").collect();
		const sales = await ctx.db.query("sale").collect();
		// With no index, rows come in the order they were added, which is
		// the order fees and shipping are split in.
		const saleLines = await ctx.db.query("saleItem").collect();

		const saleById = new Map(sales.map((row) => [row._id, row]));
		const linesBySale = new Map<Id<"sale">, Doc<"saleItem">[]>();
		const repairLine = new Map<Id<"repair">, Doc<"saleItem">>();
		for (const line of saleLines) {
			const rows = linesBySale.get(line.saleId) ?? [];
			rows.push(line);
			linesBySale.set(line.saleId, rows);
			if ("repairId" in line) repairLine.set(line.repairId, line);
		}

		// Maps make each lookup quick, like a hash join in SQL.
		const deviceById = new Map(devices.map((row) => [row._id, row]));
		const partById = new Map(parts.map((row) => [row._id, row]));
		const partsByRepair = new Map<Id<"repair">, Doc<"part">[]>();
		for (const { repairId, partId } of repairParts) {
			const rows = partsByRepair.get(repairId) ?? [];
			rows.push(found(partById.get(partId)));
			partsByRepair.set(repairId, rows);
		}

		return repairs.map((repair) => {
			const device = found(deviceById.get(repair.deviceId));
			const usedParts = partsByRepair.get(repair._id) ?? [];
			const cost = repairCost(device, usedParts);
			const line = repairLine.get(repair._id);
			const sale = line && found(saleById.get(line.saleId));
			return {
				_id: repair._id,
				title: device.title,
				deviceType: device.type,
				partCount: usedParts.length,
				cost,
				...saleResult(
					sale && {
						sale,
						line,
						lines: linesBySale.get(sale._id) ?? [],
					},
					cost,
				),
			};
		});
	},
});

// One repair with its device and parts, or null if it doesn't exist.
export const get = query({
	args: { repairId: v.string() }, // from the page's URL, so it could be anything
	handler: async (ctx, args) => {
		const repairId = ctx.db.normalizeId("repair", args.repairId);
		const repair = repairId && (await ctx.db.get("repair", repairId));
		if (!repair) return null;

		const device = found(await ctx.db.get("device", repair.deviceId));
		const repairParts = await findRepairParts(ctx, repair._id);
		const parts = await Promise.all(
			repairParts.map(async (row) => {
				const part = found(await ctx.db.get("part", row.partId));
				return {
					repairPartId: row._id,
					title: part.title,
					cost: part.cost,
					purchase: found(
						await ctx.db.get("purchase", part.purchaseId),
					),
				};
			}),
		);
		const cost = repairCost(device, parts);
		return {
			repair,
			device,
			devicePurchase: found(
				await ctx.db.get("purchase", device.purchaseId),
			),
			devicePhotoCount: await countPhotos(ctx, device._id),
			parts,
			cost,
			...saleResult(await findSale(ctx, repair._id), cost),
		};
	},
});

// Starts a repair, which takes the device out of the available list.
export const create = mutation({
	args: { deviceId: v.id("device") },
	handler: async (ctx, { deviceId }) => {
		const device = await ctx.db.get("device", deviceId);
		if (!device) throw new ConvexError("This device was deleted.");
		if (!device.isAvailable) {
			throw new ConvexError(`"${device.title}" isn't available.`);
		}
		if (device.isScrap) {
			throw new ConvexError(
				`"${device.title}" is marked as scrap. Unmark it before repairing it.`,
			);
		}
		// A device with a repair is never available, so this also keeps
		// deviceId unique. Two calls at once can't both pass the check, because
		// mutations are serializable transactions.
		await patchItem(
			ctx,
			{ itemType: "device", itemId: deviceId },
			{ isAvailable: false },
		);
		return await ctx.db.insert("repair", { deviceId });
	},
});

export const setNote = mutation({
	args: { repairId: v.id("repair"), note: v.string() },
	handler: async (ctx, { repairId, note }) => {
		await assertRepairExists(ctx, repairId);
		await ctx.db.patch("repair", repairId, {
			note: optionalText(note),
			updatedTime: Date.now(),
		});
	},
});

// Uses an available part in a repair.
export const addPart = mutation({
	args: { repairId: v.id("repair"), partId: v.id("part") },
	handler: async (ctx, { repairId, partId }) => {
		await assertRepairExists(ctx, repairId);
		const ref = { itemType: "part" as const, itemId: partId };
		const part = await getItem(ctx, ref);
		if (!part.isAvailable) {
			throw new ConvexError(`"${part.title}" isn't available.`);
		}
		// A sold repair can still get parts, but not ones bought after it sold.
		const sale = (await findSale(ctx, repairId))?.sale;
		if (sale?.saleDate) {
			const purchase = found(
				await ctx.db.get("purchase", part.purchaseId),
			);
			if (purchase.purchaseDate > sale.saleDate) {
				throw new ConvexError(
					`"${part.title}" was bought after this repair sold (${sale.saleDate}).`,
				);
			}
		}
		await patchItem(ctx, ref, { isAvailable: false });
		await ctx.db.insert("repairPart", { repairId, partId });
	},
});

// Takes a part out of a repair and makes it available again.
export const removePart = mutation({
	args: { repairPartId: v.id("repairPart") },
	handler: async (ctx, { repairPartId }) => {
		const repairPart = await ctx.db.get("repairPart", repairPartId);
		if (!repairPart) {
			throw new ConvexError("This part was already removed.");
		}
		await ctx.db.delete("repairPart", repairPartId);
		await patchItem(
			ctx,
			{ itemType: "part", itemId: repairPart.partId },
			{ isAvailable: true },
		);
	},
});

// Deletes a repair, and makes its device and parts available again.
export const remove = mutation({
	args: { repairId: v.id("repair") },
	handler: async (ctx, { repairId }) => {
		const repair = await ctx.db.get("repair", repairId);
		if (!repair) throw new ConvexError("This repair was already deleted.");
		await assertRepairUnused(ctx, repairId);

		for (const row of await findRepairParts(ctx, repairId)) {
			await ctx.db.delete("repairPart", row._id);
			await patchItem(
				ctx,
				{ itemType: "part", itemId: row.partId },
				{ isAvailable: true },
			);
		}
		await ctx.db.delete("repair", repairId);
		await patchItem(
			ctx,
			{ itemType: "device", itemId: repair.deviceId },
			{ isAvailable: true },
		);
	},
});

function findRepairParts(ctx: QueryCtx, repairId: Id<"repair">) {
	return ctx.db
		.query("repairPart")
		.withIndex("by_repairId", (q) => q.eq("repairId", repairId))
		.collect();
}

async function assertRepairExists(ctx: QueryCtx, repairId: Id<"repair">) {
	if (!(await ctx.db.get("repair", repairId))) {
		throw new ConvexError("This repair was deleted.");
	}
}

// Rows that others link to can't be deleted, so a missing one is a bug.
function found<Row>(row: Row | null | undefined): Row {
	if (!row) throw new Error("A linked row is missing");
	return row;
}

type InSale = {
	sale: Doc<"sale">;
	line: Doc<"saleItem">; // the line that sells the repair
	lines: Doc<"saleItem">[]; // all of the sale's lines, in order
};

// A repair's status, and if it's in a sale, the sale and the profit. Pending
// until a sale lists it; then listed, or sold once the sale has a date. A
// listed repair's profit is what it would make at the listed price.
function saleResult(inSale: InSale | null | undefined, cost: number) {
	if (!inSale) {
		return { status: "pending" as const, sale: null, profit: undefined };
	}
	const { sale, line, lines } = inSale;
	const share = lineShares(sale, lines).get(line._id) ?? 0;
	return {
		status: sale.saleDate ? ("sold" as const) : ("listed" as const),
		sale: {
			_id: sale._id,
			saleDate: sale.saleDate,
			price: line.price,
			share,
		},
		profit: repairProfit(line.price, share, cost),
	};
}

/** The sale a repair is in, if any. A repair is in at most one sale. */
async function findSale(
	ctx: QueryCtx,
	repairId: Id<"repair">,
): Promise<InSale | null> {
	const [line] = await repairLines(ctx, repairId);
	if (!line) return null;
	const sale = found(await ctx.db.get("sale", line.saleId));
	return { sale, line, lines: await linesOfSale(ctx, sale._id) };
}
