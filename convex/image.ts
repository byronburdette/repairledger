import { ConvexError, v, type Infer } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { imageProblem } from "./lib/image";
import { optionalText } from "./lib/validate";

// What an image belongs to: a device or repair (photos) or purchase (receipts).
const imageOwner = v.union(
	v.object({ deviceId: v.id("device") }),
	v.object({ repairId: v.id("repair") }),
	v.object({ purchaseId: v.id("purchase") }),
);
export type ImageOwner = Infer<typeof imageOwner>;

// An owner's images, oldest first, each with a URL to show it.
export const list = query({
	args: { owner: imageOwner },
	handler: async (ctx, { owner }) => {
		const images = await findImages(ctx, owner);
		return await Promise.all(
			images.map(async ({ _id, storageId, note }) => ({
				_id,
				note,
				url: await ctx.storage.getUrl(storageId),
			})),
		);
	},
});

// Saves a file and its row. Files live in Convex's file storage, outside the
// tables, but storing one is still part of the transaction: if anything here
// fails, the file isn't kept either.
export const add = mutation({
	args: { owner: imageOwner, type: v.string(), bytes: v.bytes() },
	handler: async (ctx, { owner, type, bytes }) => {
		const problem = imageProblem(type, bytes.byteLength);
		if (problem) throw new ConvexError(problem);
		if (!(await ownerExists(ctx, owner))) {
			throw new ConvexError("What this image belongs to was deleted.");
		}
		const storageId = await ctx.storage.store(new Blob([bytes], { type }));
		return await ctx.db.insert("image", { storageId, ...owner });
	},
});

export const setNote = mutation({
	args: { imageId: v.id("image"), note: v.string() },
	handler: async (ctx, { imageId, note }) => {
		const image = await ctx.db.get("image", imageId);
		if (!image) throw new ConvexError("This image was deleted.");
		await ctx.db.patch("image", imageId, { note: optionalText(note) });
	},
});

// Deletes an image along with its stored file.
export const remove = mutation({
	args: { imageId: v.id("image") },
	handler: async (ctx, { imageId }) => {
		const image = await ctx.db.get("image", imageId);
		if (!image) throw new ConvexError("This image was already deleted.");
		await ctx.storage.delete(image.storageId);
		await ctx.db.delete("image", imageId);
	},
});

function findImages(ctx: QueryCtx, owner: ImageOwner) {
	const images = ctx.db.query("image");
	if ("deviceId" in owner) {
		return images
			.withIndex("by_deviceId", (q) => q.eq("deviceId", owner.deviceId))
			.collect();
	}
	if ("repairId" in owner) {
		return images
			.withIndex("by_repairId", (q) => q.eq("repairId", owner.repairId))
			.collect();
	}
	return images
		.withIndex("by_purchaseId", (q) => q.eq("purchaseId", owner.purchaseId))
		.collect();
}

async function ownerExists(ctx: QueryCtx, owner: ImageOwner) {
	const row =
		"deviceId" in owner
			? await ctx.db.get("device", owner.deviceId)
			: "repairId" in owner
				? await ctx.db.get("repair", owner.repairId)
				: await ctx.db.get("purchase", owner.purchaseId);
	return row !== null;
}
