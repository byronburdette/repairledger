import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// A Convex schema is like your CREATE TABLE statements, but there are no
// migration scripts: saving this file pushes it to the running deployment.
// Convex adds `_id` (primary key) and `_creationTime` to every table.
//
// Differences from SQL to keep in mind:
// - v.id("purchase") is typed like a foreign key, but Convex doesn't check
//   that the row exists or stop you deleting it. Our mutations do that.
// - There are no UNIQUE constraints. A mutation looks the value up by index
//   before inserting. That's safe because mutations are serializable
//   transactions, so two can't both see "not there yet" and both commit.
// - A query only uses an index if you name it with withIndex(). There's no
//   query planner choosing one for you.
//
// All money fields are integer cents. All dates are YYYY-MM-DD text.

export const deviceType = v.union(
	v.literal("phone"),
	v.literal("laptop"),
	v.literal("console"),
	v.literal("controller"),
	v.literal("cpu"),
	v.literal("motherboard"),
	v.literal("gpu"),
	v.literal("other"),
);

export const market = v.union(
	v.literal("ebay"),
	v.literal("facebook"),
	v.literal("amazon"),
	v.literal("local"),
	v.literal("other"),
);

// Fields shared by every kind of sale line.
const saleLine = { saleId: v.id("sale"), price: v.number() };

// Fields shared by every kind of image.
const imageFile = {
	storageId: v.id("_storage"),
	note: v.optional(v.string()),
};

export default defineSchema({
	purchase: defineTable({
		title: v.string(),
		market,
		seller: v.optional(v.string()),
		listingUrl: v.optional(v.string()),
		cost: v.number(), // total paid incl. shipping/tax
		isConsumable: v.boolean(), // true = overhead, no item rows
		purchaseDate: v.string(),
		updatedTime: v.optional(v.number()),
	}).index("by_purchaseDate", ["purchaseDate"]),

	device: defineTable({
		purchaseId: v.id("purchase"),
		type: deviceType,
		title: v.string(),
		cost: v.number(), // this unit's share of the purchase
		isAvailable: v.boolean(),
		isScrap: v.boolean(),
		disposeDate: v.optional(v.string()), // set when trashed or donated
		note: v.optional(v.string()),
		updatedTime: v.optional(v.number()),
	})
		.index("by_purchaseId", ["purchaseId"])
		.index("by_isAvailable", ["isAvailable"])
		.index("by_disposeDate", ["disposeDate"]),

	part: defineTable({
		purchaseId: v.id("purchase"),
		title: v.string(),
		cost: v.number(),
		isAvailable: v.boolean(),
		disposeDate: v.optional(v.string()),
		updatedTime: v.optional(v.number()),
	})
		.index("by_purchaseId", ["purchaseId"])
		.index("by_isAvailable", ["isAvailable"])
		.index("by_disposeDate", ["disposeDate"]),

	tool: defineTable({
		purchaseId: v.id("purchase"),
		title: v.string(),
		cost: v.number(),
		isAvailable: v.boolean(),
		disposeDate: v.optional(v.string()),
		note: v.optional(v.string()),
		updatedTime: v.optional(v.number()),
	})
		.index("by_purchaseId", ["purchaseId"])
		.index("by_isAvailable", ["isAvailable"])
		.index("by_disposeDate", ["disposeDate"]),

	repair: defineTable({
		deviceId: v.id("device"), // unique, enforced by mutations
		note: v.optional(v.string()),
		updatedTime: v.optional(v.number()),
	}).index("by_deviceId", ["deviceId"]),

	repairPart: defineTable({
		repairId: v.id("repair"),
		partId: v.id("part"), // unique, enforced by mutations
	})
		.index("by_repairId", ["repairId"])
		.index("by_partId", ["partId"]),

	sale: defineTable({
		market,
		customer: v.optional(v.string()),
		fees: v.number(),
		shippingCost: v.number(),
		saleDate: v.optional(v.string()), // empty = listed, set = sold
		updatedTime: v.optional(v.number()),
	}).index("by_saleDate", ["saleDate"]),

	// A union means each row must match exactly one of these shapes, and a
	// field that isn't in the shape is rejected. In SQL you'd use nullable
	// foreign keys plus a CHECK that exactly one is set.
	saleItem: defineTable(
		v.union(
			v.object({
				...saleLine,
				repairId: v.id("repair"),
				note: v.optional(v.string()),
			}),
			v.object({
				...saleLine,
				deviceId: v.id("device"),
				note: v.optional(v.string()),
			}),
			v.object({
				...saleLine,
				partId: v.id("part"),
				note: v.optional(v.string()),
			}),
			v.object({
				...saleLine,
				toolId: v.id("tool"),
				note: v.optional(v.string()),
			}),
			v.object({
				...saleLine,
				scrapDeviceId: v.id("device"), // a part harvested from this device
				note: v.string(), // required: names the harvested part
			}),
		),
	)
		.index("by_saleId", ["saleId"])
		.index("by_repairId", ["repairId"])
		.index("by_deviceId", ["deviceId"])
		.index("by_partId", ["partId"])
		.index("by_toolId", ["toolId"])
		.index("by_scrapDeviceId", ["scrapDeviceId"]),

	image: defineTable(
		v.union(
			v.object({ ...imageFile, deviceId: v.id("device") }),
			v.object({ ...imageFile, repairId: v.id("repair") }),
			v.object({ ...imageFile, purchaseId: v.id("purchase") }), // receipts
		),
	)
		.index("by_deviceId", ["deviceId"])
		.index("by_repairId", ["repairId"])
		.index("by_purchaseId", ["purchaseId"]),
});
