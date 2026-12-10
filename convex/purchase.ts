import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertCents, formatCents, splitEvenly } from "./lib/money";
import {
	isDate,
	isWebLink,
	maxUnits,
	optionalText,
	requireText,
} from "./lib/validate";
import { deviceType, market } from "./schema";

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

export const list = query({
	args: {},
	handler: async (ctx) => {
		// Like ORDER BY purchaseDate DESC, using the index for the order.
		return await ctx.db
			.query("purchase")
			.withIndex("by_purchaseDate")
			.order("desc")
			.collect();
	},
});

// Saves a purchase and one row per unit. A mutation is a single transaction,
// so if any check or insert fails, none of the rows are saved.
export const create = mutation({
	// Checked at runtime too, so a call with the wrong shape is rejected.
	args: {
		title: v.string(),
		market,
		seller: v.optional(v.string()),
		listingUrl: v.optional(v.string()),
		cost: v.number(),
		isConsumable: v.boolean(),
		purchaseDate: v.string(),
		groups: v.array(itemGroup),
	},
	handler: async (ctx, { groups, ...purchase }) => {
		assertCents(purchase.cost);
		if (!isDate(purchase.purchaseDate)) {
			throw new ConvexError("Purchase date isn't a valid date.");
		}
		const listingUrl = optionalText(purchase.listingUrl);
		if (listingUrl && !isWebLink(listingUrl)) {
			throw new ConvexError("Listing URL must start with https://");
		}

		if (purchase.isConsumable) {
			if (groups.length > 0) {
				throw new ConvexError(
					"A consumable purchase can't have items.",
				);
			}
		} else {
			checkGroups(groups, purchase.cost);
		}

		const purchaseId = await ctx.db.insert("purchase", {
			...purchase,
			title: requireText(purchase.title, "Title"),
			seller: optionalText(purchase.seller),
			listingUrl,
		});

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
		return purchaseId;
	},
});

function checkGroups(
	groups: { quantity: number; cost: number }[],
	purchaseCost: number,
) {
	if (groups.length === 0) {
		throw new ConvexError("Add at least one item.");
	}
	let units = 0;
	let total = 0;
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
	if (total !== purchaseCost) {
		throw new ConvexError(
			`Item costs add up to ${formatCents(total)}, but the purchase cost ${formatCents(purchaseCost)}.`,
		);
	}
}
