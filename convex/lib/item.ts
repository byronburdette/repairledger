import { ConvexError, v, type Infer } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

// Points to a row in one of the three item tables. In SQL terms it's a
// foreign key that also says which table it's for.
export const itemRef = v.union(
	v.object({ itemType: v.literal("device"), itemId: v.id("device") }),
	v.object({ itemType: v.literal("part"), itemId: v.id("part") }),
	v.object({ itemType: v.literal("tool"), itemId: v.id("tool") }),
);
export type ItemRef = Infer<typeof itemRef>;

type Item = Doc<"device"> | Doc<"part"> | Doc<"tool">;

/** Loads an item, and throws if it's gone. */
export async function getItem(ctx: QueryCtx, ref: ItemRef): Promise<Item> {
	const item = await findItem(ctx, ref);
	if (!item) throw new ConvexError("This item was deleted.");
	return item;
}

function findItem(ctx: QueryCtx, ref: ItemRef): Promise<Item | null> {
	switch (ref.itemType) {
		case "device":
			return ctx.db.get("device", ref.itemId);
		case "part":
			return ctx.db.get("part", ref.itemId);
		case "tool":
			return ctx.db.get("tool", ref.itemId);
	}
}

type Changes = { isAvailable: boolean; disposeDate?: string };

/** Changes fields that all three tables have, and sets updatedTime. */
export function patchItem(ctx: MutationCtx, ref: ItemRef, changes: Changes) {
	const values = { ...changes, updatedTime: Date.now() };
	switch (ref.itemType) {
		case "device":
			return ctx.db.patch("device", ref.itemId, values);
		case "part":
			return ctx.db.patch("part", ref.itemId, values);
		case "tool":
			return ctx.db.patch("tool", ref.itemId, values);
	}
}
