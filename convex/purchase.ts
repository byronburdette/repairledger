import { ConvexError, v, type Infer, type ObjectType } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
	mutation,
	query,
	type MutationCtx,
	type QueryCtx,
} from "./_generated/server";
import {
	assertDeviceUnused,
	assertPartUnused,
	assertToolUnused,
	hasRepair,
	hasScrapLines,
} from "./lib/dependents";
import type { ItemRef } from "./lib/item";
import { countPhotos } from "./lib/photos";
import { firstSaleDate, saleLinesOf } from "./lib/sale";
import { assertCents, formatCents, splitEvenly } from "./lib/money";
import {
	isDate,
	isWebLink,
	maxUnits,
	optionalText,
	requireText,
} from "./lib/validate";
import { deviceType, market } from "./schema";

const purchaseFields = {
	title: v.string(),
	market,
	seller: v.optional(v.string()),
	listingUrl: v.optional(v.string()),
	cost: v.number(),
	isConsumable: v.boolean(),
	purchaseDate: v.string(),
};

// Fields shared by every kind of item group.
const groupFields = {
	title: v.string(),
	quantity: v.number(),
	cost: v.number(), // for the whole group, split across its units
};

const itemGroup = v.union(
	v.object({
		...groupFields,
		itemType: v.literal("device"),
		deviceType,
		isScrap: v.boolean(),
		note: v.optional(v.string()),
	}),
	v.object({ ...groupFields, itemType: v.literal("part") }),
	v.object({
		...groupFields,
		itemType: v.literal("tool"),
		note: v.optional(v.string()),
	}),
);

// New values for an item that's already saved. Its type can't change, since
// each type has its own table.
const itemFields = { title: v.string(), cost: v.number() };
const itemEdit = v.union(
	v.object({
		...itemFields,
		itemType: v.literal("device"),
		itemId: v.id("device"),
		deviceType,
		isScrap: v.boolean(),
		note: v.optional(v.string()),
	}),
	v.object({
		...itemFields,
		itemType: v.literal("part"),
		itemId: v.id("part"),
	}),
	v.object({
		...itemFields,
		itemType: v.literal("tool"),
		itemId: v.id("tool"),
		note: v.optional(v.string()),
	}),
);

// Every purchase with how many devices, parts and tools it has. In SQL this
// would be a LEFT JOIN with GROUP BY. Convex has neither, so the query reads
// the rows and counts them in code. useQuery re-runs it when any row it read
// changes, so the counts are always current.
//
// It reads each item table once instead of once per purchase, because Convex
// limits how many lookups a query can do (4,096) as well as rows (32,000).
export const list = query({
	args: {},
	handler: async (ctx) => {
		// Like ORDER BY purchaseDate DESC, using the index for the order.
		const purchases = await ctx.db
			.query("purchase")
			.withIndex("by_purchaseDate")
			.order("desc")
			.collect();

		const devices = countByPurchase(await ctx.db.query("device").collect());
		const parts = countByPurchase(await ctx.db.query("part").collect());
		const tools = countByPurchase(await ctx.db.query("tool").collect());

		return purchases.map((purchase) => ({
			...purchase,
			itemCounts: {
				device: devices.get(purchase._id) ?? 0,
				part: parts.get(purchase._id) ?? 0,
				tool: tools.get(purchase._id) ?? 0,
			},
		}));
	},
});

// One purchase with all its items, or null if it doesn't exist.
export const get = query({
	// A plain string, because it comes from the page's URL and could be
	// anything. v.id("purchase") would throw on a mistyped address.
	args: { purchaseId: v.string() },
	handler: async (ctx, args) => {
		const purchaseId = ctx.db.normalizeId("purchase", args.purchaseId);
		const purchase =
			purchaseId && (await ctx.db.get("purchase", purchaseId));
		if (!purchase) return null;

		const { devices, parts, tools } = await getItems(ctx, purchase._id);
		// An unavailable item is in a repair, in a sale, or disposed of.
		const sale = (item: { isAvailable: boolean }, ref: ItemRef) =>
			item.isAvailable ? undefined : findDirectSale(ctx, ref);
		return {
			purchase,
			devices: await Promise.all(
				devices.map(async (device) => ({
					...device,
					photoCount: await countPhotos(ctx, device._id),
					repairId: device.isAvailable
						? undefined
						: await findDeviceRepair(ctx, device._id),
					sale: await sale(device, {
						itemType: "device",
						itemId: device._id,
					}),
				})),
			),
			parts: await Promise.all(
				parts.map(async (part) => ({
					...part,
					repairId: part.isAvailable
						? undefined
						: await findPartRepair(ctx, part._id),
					sale: await sale(part, {
						itemType: "part",
						itemId: part._id,
					}),
				})),
			),
			tools: await Promise.all(
				tools.map(async (tool) => ({
					...tool,
					sale: await sale(tool, {
						itemType: "tool",
						itemId: tool._id,
					}),
				})),
			),
		};
	},
});

// Saves a purchase and one row per unit. A mutation is a single transaction,
// so if any check or insert fails, none of the rows are saved.
export const create = mutation({
	// Checked at runtime too, so a call with the wrong shape is rejected.
	args: { ...purchaseFields, groups: v.array(itemGroup) },
	handler: async (ctx, { groups, ...fields }) => {
		const purchase = checkPurchase(fields);
		checkItems(purchase, [], groups);
		const purchaseId = await ctx.db.insert("purchase", purchase);
		await insertGroups(ctx, purchaseId, groups);
		return purchaseId;
	},
});

// Saves changes to a purchase and its items in one transaction. `items` are
// the saved items to keep, `removedIds` the ones to delete, and `groups` new
// ones to add.
export const update = mutation({
	args: {
		purchaseId: v.id("purchase"),
		...purchaseFields,
		items: v.array(itemEdit),
		removedIds: v.array(
			v.union(v.id("device"), v.id("part"), v.id("tool")),
		),
		groups: v.array(itemGroup),
	},
	handler: async (
		ctx,
		{ purchaseId, items, removedIds, groups, ...fields },
	) => {
		const saved = await ctx.db.get("purchase", purchaseId);
		if (!saved) throw new ConvexError("This purchase was deleted.");

		const purchase = checkPurchase(fields);
		checkItems(purchase, items, groups);
		if (isChanged(saved, purchase)) {
			await ctx.db.patch("purchase", purchaseId, {
				...purchase,
				updatedTime: Date.now(),
			});
		}

		// Each kept item is taken out of these maps, so what's left over
		// should be exactly the removed ones.
		const rows = await getItems(ctx, purchaseId);
		checkDisposeDates(rows, purchase.purchaseDate);
		if (purchase.purchaseDate > saved.purchaseDate) {
			await checkSaleDates(ctx, rows, purchase.purchaseDate);
		}
		const devices = new Map(rows.devices.map((row) => [row._id, row]));
		const parts = new Map(rows.parts.map((row) => [row._id, row]));
		const tools = new Map(rows.tools.map((row) => [row._id, row]));

		for (const item of items) {
			const title = requireText(item.title, "Item title");
			const { cost } = item;
			const updatedTime = Date.now();
			switch (item.itemType) {
				case "device": {
					const row = take(devices, item.itemId);
					const changes = {
						title,
						cost,
						type: item.deviceType,
						isScrap: item.isScrap,
						note: optionalText(item.note),
					};
					await checkScrapChange(ctx, row, item.isScrap);
					if (isChanged(row, changes)) {
						await ctx.db.patch("device", row._id, {
							...changes,
							updatedTime,
						});
					}
					break;
				}
				case "part": {
					const row = take(parts, item.itemId);
					const changes = { title, cost };
					if (isChanged(row, changes)) {
						await ctx.db.patch("part", row._id, {
							...changes,
							updatedTime,
						});
					}
					break;
				}
				case "tool": {
					const row = take(tools, item.itemId);
					const changes = {
						title,
						cost,
						note: optionalText(item.note),
					};
					if (isChanged(row, changes)) {
						await ctx.db.patch("tool", row._id, {
							...changes,
							updatedTime,
						});
					}
					break;
				}
			}
		}

		// Never delete an item just because the form didn't mention it: it
		// could have been added in another tab.
		const removed = new Set<string>(removedIds);
		const leftover = [...devices.keys(), ...parts.keys(), ...tools.keys()];
		if (
			leftover.length !== removed.size ||
			!leftover.every((id) => removed.has(id))
		) {
			throw itemsChanged();
		}
		await deleteItems(ctx, {
			devices: [...devices.values()],
			parts: [...parts.values()],
			tools: [...tools.values()],
		});

		await insertGroups(ctx, purchaseId, groups);
	},
});

// Deletes a purchase and its items, unless something depends on any of them.
export const remove = mutation({
	args: { purchaseId: v.id("purchase") },
	handler: async (ctx, { purchaseId }) => {
		const purchase = await ctx.db.get("purchase", purchaseId);
		if (!purchase) throw new ConvexError("This purchase was deleted.");

		const image = await ctx.db
			.query("image")
			.withIndex("by_purchaseId", (q) => q.eq("purchaseId", purchaseId))
			.first();
		if (image) {
			throw new ConvexError(
				"This purchase can't be deleted: it has receipts.",
			);
		}
		await deleteItems(ctx, await getItems(ctx, purchaseId));
		await ctx.db.delete("purchase", purchaseId);
	},
});

type Items = {
	devices: Doc<"device">[];
	parts: Doc<"part">[];
	tools: Doc<"tool">[];
};

// Index order ends with creation time, so items stay in the order they were
// entered.
async function getItems(
	ctx: QueryCtx,
	purchaseId: Id<"purchase">,
): Promise<Items> {
	const devices = await ctx.db
		.query("device")
		.withIndex("by_purchaseId", (q) => q.eq("purchaseId", purchaseId))
		.collect();
	const parts = await ctx.db
		.query("part")
		.withIndex("by_purchaseId", (q) => q.eq("purchaseId", purchaseId))
		.collect();
	const tools = await ctx.db
		.query("tool")
		.withIndex("by_purchaseId", (q) => q.eq("purchaseId", purchaseId))
		.collect();
	return { devices, parts, tools };
}

// The repair that a device or part is in, if any.
async function findDeviceRepair(ctx: QueryCtx, deviceId: Id<"device">) {
	const repair = await ctx.db
		.query("repair")
		.withIndex("by_deviceId", (q) => q.eq("deviceId", deviceId))
		.first();
	return repair?._id;
}

// The sale that sells an item as is (not as part of a repair or as scrap).
async function findDirectSale(ctx: QueryCtx, ref: ItemRef) {
	const lines = ctx.db.query("saleItem");
	const line =
		ref.itemType === "device"
			? await lines
					.withIndex("by_deviceId", (q) =>
						q.eq("deviceId", ref.itemId),
					)
					.first()
			: ref.itemType === "part"
				? await lines
						.withIndex("by_partId", (q) =>
							q.eq("partId", ref.itemId),
						)
						.first()
				: await lines
						.withIndex("by_toolId", (q) =>
							q.eq("toolId", ref.itemId),
						)
						.first();
	const sale = line && (await ctx.db.get("sale", line.saleId));
	return sale ? { _id: sale._id, saleDate: sale.saleDate } : undefined;
}

async function findPartRepair(ctx: QueryCtx, partId: Id<"part">) {
	const repairPart = await ctx.db
		.query("repairPart")
		.withIndex("by_partId", (q) => q.eq("partId", partId))
		.first();
	return repairPart?.repairId;
}

// Adds one row per unit, splitting each group's cost across its units.
async function insertGroups(
	ctx: MutationCtx,
	purchaseId: Id<"purchase">,
	groups: Infer<typeof itemGroup>[],
) {
	for (const group of groups) {
		const title = requireText(group.title, "Item title");
		for (const cost of splitEvenly(group.cost, group.quantity)) {
			const item = { purchaseId, title, cost, isAvailable: true };
			switch (group.itemType) {
				case "device":
					await ctx.db.insert("device", {
						...item,
						type: group.deviceType,
						isScrap: group.isScrap,
						note: optionalText(group.note),
					});
					break;
				case "part":
					await ctx.db.insert("part", item);
					break;
				case "tool":
					await ctx.db.insert("tool", {
						...item,
						note: optionalText(group.note),
					});
					break;
			}
		}
	}
}

async function deleteItems(ctx: MutationCtx, items: Items) {
	for (const device of items.devices) {
		await assertDeviceUnused(ctx, device);
		await ctx.db.delete("device", device._id);
	}
	for (const part of items.parts) {
		await assertPartUnused(ctx, part);
		await ctx.db.delete("part", part._id);
	}
	for (const tool of items.tools) {
		await assertToolUnused(ctx, tool);
		await ctx.db.delete("tool", tool._id);
	}
}

// Nothing can be disposed of before it was bought.
function checkDisposeDates(items: Items, purchaseDate: string) {
	for (const item of [...items.devices, ...items.parts, ...items.tools]) {
		if (item.disposeDate && item.disposeDate < purchaseDate) {
			throw new ConvexError(
				`The purchase date can't be after "${item.title}" was disposed of (${item.disposeDate}).`,
			);
		}
	}
}

// Nothing can be sold before it was bought. Only needed when the purchase
// date moves later.
async function checkSaleDates(
	ctx: QueryCtx,
	items: Items,
	purchaseDate: string,
) {
	const refs = [
		...items.devices.map((row) => ({
			row,
			ref: { itemType: "device" as const, itemId: row._id },
		})),
		...items.parts.map((row) => ({
			row,
			ref: { itemType: "part" as const, itemId: row._id },
		})),
		...items.tools.map((row) => ({
			row,
			ref: { itemType: "tool" as const, itemId: row._id },
		})),
	];
	for (const { row, ref } of refs) {
		// Scrap lines leave a device available, so check every device.
		if (row.isAvailable && ref.itemType !== "device") continue;
		const saleDate = await firstSaleDate(ctx, await saleLinesOf(ctx, ref));
		if (saleDate && saleDate < purchaseDate) {
			throw new ConvexError(
				`The purchase date can't be after "${row.title}" was sold (${saleDate}).`,
			);
		}
	}
}

// A scrap device can't have a repair, and a device with scrap lines must stay
// scrap.
async function checkScrapChange(
	ctx: QueryCtx,
	device: Doc<"device">,
	isScrap: boolean,
) {
	if (isScrap && !device.isScrap && (await hasRepair(ctx, device))) {
		throw new ConvexError(
			`"${device.title}" can't be marked as scrap: it has a repair.`,
		);
	}
	if (!isScrap && device.isScrap && (await hasScrapLines(ctx, device))) {
		throw new ConvexError(
			`"${device.title}" must stay marked as scrap: parts from it are in a sale.`,
		);
	}
}

/** Removes a row from the map and returns it. */
function take<Key, Row>(rows: Map<Key, Row>, id: Key): Row {
	const row = rows.get(id);
	if (row === undefined) throw itemsChanged();
	rows.delete(id);
	return row;
}

function itemsChanged() {
	return new ConvexError(
		"This purchase's items were changed somewhere else. Reload the page and try again.",
	);
}

/** True if any of the new values differs from the saved row. */
function isChanged<Row extends object>(row: Row, changes: Partial<Row>) {
	return (Object.keys(changes) as (keyof Row)[]).some(
		(key) => row[key] !== changes[key],
	);
}

function countByPurchase(items: { purchaseId: Id<"purchase"> }[]) {
	const counts = new Map<Id<"purchase">, number>();
	for (const { purchaseId } of items) {
		counts.set(purchaseId, (counts.get(purchaseId) ?? 0) + 1);
	}
	return counts;
}

type PurchaseFields = ObjectType<typeof purchaseFields>;

/** Checks a purchase's own fields, and returns them tidied up for saving. */
function checkPurchase(purchase: PurchaseFields) {
	assertCents(purchase.cost);
	if (!isDate(purchase.purchaseDate)) {
		throw new ConvexError("Purchase date isn't a valid date.");
	}
	const listingUrl = optionalText(purchase.listingUrl);
	if (listingUrl && !isWebLink(listingUrl)) {
		throw new ConvexError("Listing URL must start with https://");
	}
	return {
		...purchase,
		title: requireText(purchase.title, "Title"),
		seller: optionalText(purchase.seller),
		listingUrl,
	};
}

/** Checks that saved items plus new groups add up to the purchase's cost. */
function checkItems(
	purchase: PurchaseFields,
	items: { cost: number }[],
	groups: { quantity: number; cost: number }[],
) {
	if (purchase.isConsumable) {
		if (items.length + groups.length > 0) {
			throw new ConvexError("A consumable purchase can't have items.");
		}
		return;
	}
	if (items.length + groups.length === 0) {
		throw new ConvexError("Add at least one item.");
	}
	let units = items.length;
	let total = 0;
	for (const { cost } of items) {
		assertCents(cost);
		total += cost;
	}
	for (const { quantity, cost } of groups) {
		if (!Number.isSafeInteger(quantity) || quantity < 1) {
			throw new ConvexError("Quantity must be at least 1.");
		}
		assertCents(cost);
		units += quantity;
		total += cost;
	}
	if (units > maxUnits) {
		throw new ConvexError(`A purchase can have at most ${maxUnits} units.`);
	}
	if (total !== purchase.cost) {
		throw new ConvexError(
			`Item costs add up to ${formatCents(total)}, but the purchase cost ${formatCents(purchase.cost)}.`,
		);
	}
}
