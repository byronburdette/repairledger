import type { Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

/** How many photos a device has. */
export async function countPhotos(
	ctx: QueryCtx,
	deviceId: Id<"device">,
): Promise<number> {
	const photos = await ctx.db
		.query("image")
		.withIndex("by_deviceId", (q) => q.eq("deviceId", deviceId))
		.collect();
	return photos.length;
}
