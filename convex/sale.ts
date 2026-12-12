import { ConvexError, v, type Infer } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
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

// Every sale, with its total. Listed ones (no sale date) come first, then
// sold ones with the newest first.
export const list = query({
	args: {},
	handler: async (ctx) => {
		const sales = await ctx.db
			.query("sale")
			.withIndex("by_saleDate")
			.order("desc")
			.collect();
		const lines = await ctx.db.query("saleItem").collect();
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
				lineCount: saleLines.length,
				total: saleLines.reduce((sum, line) => sum + line.price, 0),
			};
		});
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

// Saves a sale and its lines, and takes the items sold out of the available
// list. Like purchase.create, it all happens in one transaction.
export const create = mutation({
	args: {
		market,
		customer: v.optional(v.string()),
		fees: v.number(),
		shippingCost: v.number(),
		saleDate: v.optional(v.string()), // empty = listed, set = sold
		lines: v.array(saleLine),
	},
	handler: async (ctx, { lines, ...fields }) => {
		assertCents(fields.fees);
		assertCents(fields.shippingCost);
		const saleDate = optionalText(fields.saleDate);
		if (saleDate !== undefined && !isDate(saleDate)) {
			throw new ConvexError("Sale date isn't a valid date.");
		}
		if (lines.length === 0) throw new ConvexError("Add at least one item.");
		for (const line of lines) assertCents(line.price);

		const saleId = await ctx.db.insert("sale", {
			...fields,
			customer: optionalText(fields.customer),
			saleDate,
		});

		for (const line of lines) {
			await addLine(ctx, saleId, saleDate, line);
		}
		return saleId;
	},
});

// Checks one line and saves it. Throwing undoes the whole sale.
async function addLine(
	ctx: MutationCtx,
	saleId: Doc<"sale">["_id"],
	saleDate: string | undefined,
	line: SaleLine,
) {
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
