import { ConvexError, v, type Infer, type ObjectType } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
	mutation,
	query,
	type MutationCtx,
	type QueryCtx,
} from "./_generated/server";
import { getItem, patchItem, type ItemRef } from "./lib/item";
import { assertCents } from "./lib/money";
import { repairCost } from "./lib/repair";
import { repairLines } from "./lib/sale";
import { isDate, optionalText, requireText } from "./lib/validate";
import { market } from "./schema";

const lineFields = { price: v.number(), note: v.optional(v.string()) };

// One line of a new sale. Each kind links to a different table.
const saleLine = v.union(
	v.object({
		...lineFields,
		lineType: v.literal("repair"),
		repairId: v.id("repair"),
	}),
	v.object({
		...lineFields,
		lineType: v.literal("device"),
		deviceId: v.id("device"),
	}),
	v.object({
		...lineFields,
		lineType: v.literal("part"),
		partId: v.id("part"),
	}),
	v.object({
		...lineFields,
		lineType: v.literal("tool"),
		toolId: v.id("tool"),
	}),
	v.object({
		price: v.number(),
		note: v.string(), // required: names the part pulled from the device
		lineType: v.literal("scrap"),
		scrapDeviceId: v.id("device"),
	}),
);
type SaleLine = Infer<typeof saleLine>;

// Every sale, with its total and the titles of what's in it. Listed ones
// (no sale date) come first, then sold ones with the newest first.
export const list = query({
	args: {},
	handler: async (ctx) => {
		const sales = await ctx.db
			.query("sale")
			.withIndex("by_saleDate")
			.order("desc")
			.collect();
		const lines = await ctx.db.query("saleItem").collect();

		// Whole tables, read once each, instead of a lookup per line.
		const titles = new Map<string, string>();
		for (const table of ["device", "part", "tool"] as const) {
			for (const row of await ctx.db.query(table).collect()) {
				titles.set(row._id, row.title);
			}
		}
		for (const repair of await ctx.db.query("repair").collect()) {
			titles.set(repair._id, titles.get(repair.deviceId) ?? "");
		}

		const linesBySale = new Map<string, Doc<"saleItem">[]>();
		for (const line of lines) {
			const saleLines = linesBySale.get(line.saleId) ?? [];
			saleLines.push(line);
			linesBySale.set(line.saleId, saleLines);
		}
		// A missing saleDate sorts first in an index, so it ends up last in
		// descending order. Move the listed sales to the top.
		const listed = sales.filter((sale) => !sale.saleDate);
		const sold = sales.filter((sale) => sale.saleDate);
		return [...listed, ...sold].map((sale) => {
			const saleLines = linesBySale.get(sale._id) ?? [];
			return {
				...sale,
				lines: saleLines.map((line) => {
					const { lineType, itemId } = lineLink(line);
					return {
						lineType,
						title: titles.get(itemId) ?? "",
						note: line.note,
					};
				}),
				lineCount: saleLines.length,
				total: saleLines.reduce((sum, line) => sum + line.price, 0),
			};
		});
	},
});

// One sale with its lines in the order they were entered, or null if it
// doesn't exist.
export const get = query({
	args: { saleId: v.string() }, // from the page's URL, so it could be anything
	handler: async (ctx, args) => {
		const saleId = ctx.db.normalizeId("sale", args.saleId);
		const sale = saleId && (await ctx.db.get("sale", saleId));
		if (!sale) return null;
		const lines = await findLines(ctx, sale._id);
		return {
			sale,
			lines: await Promise.all(
				lines.map(async (line) => ({
					saleItemId: line._id,
					price: line.price,
					note: line.note,
					...(await lineInfo(ctx, line)),
				})),
			),
		};
	},
});

// What can be added to a sale: repairs not in a sale yet, and scrap devices
// that haven't been sold whole. Available devices, parts and tools come from
// inventory.listAvailable.
export const options = query({
	args: {},
	handler: async (ctx) => {
		const lines = await ctx.db.query("saleItem").collect();
		const soldRepairs = new Set<string>();
		const soldDevices = new Set<string>();
		for (const line of lines) {
			if ("repairId" in line) soldRepairs.add(line.repairId);
			if ("deviceId" in line) soldDevices.add(line.deviceId);
		}

		const repairs = await ctx.db.query("repair").collect();
		const repairParts = await ctx.db.query("repairPart").collect();
		const devices = await ctx.db.query("device").collect();
		const parts = await ctx.db.query("part").collect();
		const purchases = await ctx.db.query("purchase").collect();
		const deviceById = new Map(devices.map((row) => [row._id, row]));
		const partById = new Map(parts.map((row) => [row._id, row]));
		const purchaseById = new Map<string, Doc<"purchase">>(
			purchases.map((row) => [row._id, row]),
		);
		const latestDate = (...items: { purchaseId: string }[]) =>
			items
				.map((item) => purchaseById.get(item.purchaseId)?.purchaseDate)
				.filter((date) => date !== undefined)
				.sort()
				.at(-1);

		return {
			repairs: repairs
				.filter((repair) => !soldRepairs.has(repair._id))
				.map((repair) => {
					const device = deviceById.get(repair.deviceId)!;
					const usedParts = repairParts
						.filter((row) => row.repairId === repair._id)
						.map((row) => partById.get(row.partId)!);
					return {
						repairId: repair._id,
						title: device.title,
						deviceType: device.type,
						partCount: usedParts.length,
						cost: repairCost(device, usedParts),
						// The sale date can't be before this.
						latestPurchaseDate: latestDate(device, ...usedParts),
					};
				}),
			scrapDevices: devices
				.filter((device) => device.isScrap)
				.filter((device) => !soldDevices.has(device._id))
				.map((device) => ({
					deviceId: device._id,
					title: device.title,
					deviceType: device.type,
					cost: device.cost,
					disposeDate: device.disposeDate,
					latestPurchaseDate: latestDate(device),
				})),
		};
	},
});

const saleFields = {
	market,
	customer: v.optional(v.string()),
	fees: v.number(),
	shippingCost: v.number(),
	saleDate: v.optional(v.string()), // empty = listed, set = sold
};

// Saves a sale and its lines, and takes the items sold out of the available
// list. Like purchase.create, it all happens in one transaction.
export const create = mutation({
	args: { ...saleFields, lines: v.array(saleLine) },
	handler: async (ctx, { lines, ...fields }) => {
		const sale = checkSale(fields);
		if (lines.length === 0) throw new ConvexError("Add at least one item.");
		const saleId = await ctx.db.insert("sale", sale);
		for (const line of lines) {
			await addLine(ctx, saleId, sale.saleDate, line);
		}
		return saleId;
	},
});

// Saves changes to a sale. `kept` are its saved lines with new prices and
// notes, `removedIds` the lines to delete, and `lines` new ones to add.
export const update = mutation({
	args: {
		saleId: v.id("sale"),
		...saleFields,
		kept: v.array(
			v.object({
				saleItemId: v.id("saleItem"),
				price: v.number(),
				note: v.optional(v.string()),
			}),
		),
		removedIds: v.array(v.id("saleItem")),
		lines: v.array(saleLine),
	},
	handler: async (ctx, { saleId, kept, removedIds, lines, ...fields }) => {
		const saved = await ctx.db.get("sale", saleId);
		if (!saved) throw new ConvexError("This sale was deleted.");
		const sale = checkSale(fields);
		if (kept.length + lines.length === 0) {
			throw new ConvexError("Add at least one item.");
		}
		if (
			Object.entries(sale).some(
				([key, value]) => saved[key as keyof typeof sale] !== value,
			)
		) {
			await ctx.db.patch("sale", saleId, {
				...sale,
				updatedTime: Date.now(),
			});
		}

		// As in purchase.update: every saved line must be either kept or
		// removed, so a line added in another tab is never lost.
		const savedLines = new Map(
			(await findLines(ctx, saleId)).map((line) => [line._id, line]),
		);
		for (const { saleItemId, price, note } of kept) {
			const line = savedLines.get(saleItemId);
			if (!line) throw linesChanged();
			savedLines.delete(saleItemId);
			assertCents(price);
			const newNote =
				"scrapDeviceId" in line
					? requireText(note ?? "", "The part's name")
					: optionalText(note);
			if (line.price !== price || line.note !== newNote) {
				await ctx.db.patch("saleItem", line._id, {
					price,
					note: newNote,
				});
			}
			await checkLineDate(ctx, line, sale.saleDate);
		}
		const removed = new Set<string>(removedIds);
		if (
			savedLines.size !== removed.size ||
			![...savedLines.keys()].every((id) => removed.has(id))
		) {
			throw linesChanged();
		}
		for (const line of savedLines.values()) {
			await removeLine(ctx, line);
		}

		for (const line of lines) {
			await addLine(ctx, saleId, sale.saleDate, line);
		}
	},
});

// Sets the sale date of a listed sale.
export const markSold = mutation({
	args: { saleId: v.id("sale"), saleDate: v.string() },
	handler: async (ctx, { saleId, saleDate }) => {
		const sale = await ctx.db.get("sale", saleId);
		if (!sale) throw new ConvexError("This sale was deleted.");
		if (!isDate(saleDate)) {
			throw new ConvexError("Sale date isn't a valid date.");
		}
		for (const line of await findLines(ctx, saleId)) {
			await checkLineDate(ctx, line, saleDate);
		}
		await ctx.db.patch("sale", saleId, {
			saleDate,
			updatedTime: Date.now(),
		});
	},
});

// Deletes a sale, and makes what it sold available again.
export const remove = mutation({
	args: { saleId: v.id("sale") },
	handler: async (ctx, { saleId }) => {
		const sale = await ctx.db.get("sale", saleId);
		if (!sale) throw new ConvexError("This sale was already deleted.");
		for (const line of await findLines(ctx, saleId)) {
			await removeLine(ctx, line);
		}
		await ctx.db.delete("sale", saleId);
	},
});

/** Checks a sale's own fields, and returns them tidied up for saving. */
function checkSale(fields: ObjectType<typeof saleFields>) {
	assertCents(fields.fees);
	assertCents(fields.shippingCost);
	const saleDate = optionalText(fields.saleDate);
	if (saleDate !== undefined && !isDate(saleDate)) {
		throw new ConvexError("Sale date isn't a valid date.");
	}
	return {
		market: fields.market,
		customer: optionalText(fields.customer),
		fees: fields.fees,
		shippingCost: fields.shippingCost,
		saleDate,
	};
}

function findLines(ctx: QueryCtx, saleId: Id<"sale">) {
	return ctx.db
		.query("saleItem")
		.withIndex("by_saleId", (q) => q.eq("saleId", saleId))
		.collect();
}

// Deletes a line. Devices, parts and tools sold as is become available again.
// A repair's items stay unavailable because of the repair, and scrap lines
// never changed availability.
async function removeLine(ctx: MutationCtx, line: Doc<"saleItem">) {
	await ctx.db.delete("saleItem", line._id);
	const link = lineLink(line);
	if (link.lineType === "device") {
		await patchItem(
			ctx,
			{ itemType: "device", itemId: link.itemId },
			{ isAvailable: true },
		);
	} else if (link.lineType === "part") {
		await patchItem(
			ctx,
			{ itemType: "part", itemId: link.itemId },
			{ isAvailable: true },
		);
	} else if (link.lineType === "tool") {
		await patchItem(
			ctx,
			{ itemType: "tool", itemId: link.itemId },
			{ isAvailable: true },
		);
	}
}

function linesChanged() {
	return new ConvexError(
		"This sale's items were changed somewhere else. Reload the page and try again.",
	);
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

// What a saved line sells, for showing it and checking its dates.
async function lineInfo(ctx: QueryCtx, line: Doc<"saleItem">) {
	const link = lineLink(line);
	if (link.lineType === "repair") {
		const repair = found(await ctx.db.get("repair", link.itemId));
		const device = found(await ctx.db.get("device", repair.deviceId));
		const repairParts = await ctx.db
			.query("repairPart")
			.withIndex("by_repairId", (q) => q.eq("repairId", repair._id))
			.collect();
		const parts = await Promise.all(
			repairParts.map(async (row) =>
				found(await ctx.db.get("part", row.partId)),
			),
		);
		const dates = await Promise.all(
			[device, ...parts].map(
				async (item) =>
					found(await ctx.db.get("purchase", item.purchaseId))
						.purchaseDate,
			),
		);
		return {
			lineType: link.lineType,
			itemId: link.itemId,
			title: device.title,
			deviceType: device.type,
			partCount: parts.length,
			cost: repairCost(device, parts),
			purchase: undefined,
			latestPurchaseDate: dates.sort().at(-1)!,
		};
	}
	const item = found(
		link.lineType === "part"
			? await ctx.db.get("part", link.itemId)
			: link.lineType === "tool"
				? await ctx.db.get("tool", link.itemId)
				: await ctx.db.get("device", link.itemId),
	);
	const purchase = found(await ctx.db.get("purchase", item.purchaseId));
	return {
		lineType: link.lineType,
		itemId: link.itemId,
		title: item.title,
		deviceType: "type" in item ? item.type : undefined,
		partCount: undefined,
		cost: item.cost,
		purchase: { _id: purchase._id, title: purchase.title },
		latestPurchaseDate: purchase.purchaseDate,
	};
}

// Nothing in a sale can be sold before it was bought.
async function checkLineDate(
	ctx: QueryCtx,
	line: Doc<"saleItem">,
	saleDate: string | undefined,
) {
	if (!saleDate) return;
	const { title, latestPurchaseDate } = await lineInfo(ctx, line);
	if (saleDate < latestPurchaseDate) {
		throw new ConvexError(
			`The sale date can't be before "${title}" was bought (${latestPurchaseDate}).`,
		);
	}
}

// Rows that others link to can't be deleted, so a missing one is a bug.
function found<Row>(row: Row | null | undefined): Row {
	if (!row) throw new Error("A linked row is missing");
	return row;
}

// Checks one line and saves it. Throwing undoes the whole sale.
async function addLine(
	ctx: MutationCtx,
	saleId: Doc<"sale">["_id"],
	saleDate: string | undefined,
	line: SaleLine,
) {
	assertCents(line.price);
	const note = optionalText(line.note);
	const { price } = line;
	switch (line.lineType) {
		case "repair": {
			const repair = await ctx.db.get("repair", line.repairId);
			if (!repair)
				throw new ConvexError("A repair in this sale was deleted.");
			const device = await getItem(ctx, {
				itemType: "device",
				itemId: repair.deviceId,
			});
			// Reads in a mutation see its own earlier writes, so this also
			// catches the same repair twice in one sale.
			if ((await repairLines(ctx, repair._id)).length > 0) {
				throw new ConvexError(
					`The repair of "${device.title}" is already in a sale.`,
				);
			}
			await checkPurchaseDate(ctx, device, saleDate);
			const repairParts = await ctx.db
				.query("repairPart")
				.withIndex("by_repairId", (q) => q.eq("repairId", repair._id))
				.collect();
			for (const row of repairParts) {
				const part = await getItem(ctx, {
					itemType: "part",
					itemId: row.partId,
				});
				await checkPurchaseDate(ctx, part, saleDate);
			}
			// The device and parts are already unavailable because of the
			// repair, so nothing else changes.
			await ctx.db.insert("saleItem", {
				saleId,
				price,
				note,
				repairId: repair._id,
			});
			break;
		}
		case "device":
		case "part":
		case "tool": {
			const ref = itemRef(line);
			const item = await getItem(ctx, ref);
			if (!item.isAvailable) {
				throw new ConvexError(`"${item.title}" isn't available.`);
			}
			await checkPurchaseDate(ctx, item, saleDate);
			await patchItem(ctx, ref, { isAvailable: false });
			const link =
				line.lineType === "device"
					? { deviceId: line.deviceId }
					: line.lineType === "part"
						? { partId: line.partId }
						: { toolId: line.toolId };
			await ctx.db.insert("saleItem", { saleId, price, note, ...link });
			break;
		}
		case "scrap": {
			const device = await getItem(ctx, {
				itemType: "device",
				itemId: line.scrapDeviceId,
			});
			if (!("isScrap" in device) || !device.isScrap) {
				throw new ConvexError(
					`"${device.title}" isn't marked as scrap.`,
				);
			}
			// Selling the rest of it in this same sale is fine.
			const wholeLines = await ctx.db
				.query("saleItem")
				.withIndex("by_deviceId", (q) => q.eq("deviceId", device._id))
				.collect();
			if (wholeLines.some((other) => other.saleId !== saleId)) {
				throw new ConvexError(
					`"${device.title}" was already sold whole, so it has no parts left to sell.`,
				);
			}
			await checkPurchaseDate(ctx, device, saleDate);
			// Scrap lines leave the device available: it can have more of
			// them, and can still be sold whole.
			await ctx.db.insert("saleItem", {
				saleId,
				price,
				note: requireText(line.note, "The part's name"),
				scrapDeviceId: device._id,
			});
			break;
		}
	}
}

function itemRef(
	line: Extract<SaleLine, { lineType: "device" | "part" | "tool" }>,
): ItemRef {
	switch (line.lineType) {
		case "device":
			return { itemType: "device", itemId: line.deviceId };
		case "part":
			return { itemType: "part", itemId: line.partId };
		case "tool":
			return { itemType: "tool", itemId: line.toolId };
	}
}

// Nothing can be sold before it was bought.
async function checkPurchaseDate(
	ctx: MutationCtx,
	item: { title: string; purchaseId: Doc<"purchase">["_id"] },
	saleDate: string | undefined,
) {
	if (!saleDate) return;
	const purchase = await ctx.db.get("purchase", item.purchaseId);
	if (purchase && saleDate < purchase.purchaseDate) {
		throw new ConvexError(
			`The sale date can't be before "${item.title}" was bought (${purchase.purchaseDate}).`,
		);
	}
}
