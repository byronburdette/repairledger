import { mutation, query } from "./_generated/server";

// Temporary: step 4 replaces this file with the real tables.

// Instead of sending SQL from the app, you write named functions that run
// inside the database. A `query` only reads, and it's live: when the rows it
// read change, Convex re-runs it and pushes the new result to every open page.
export const get = query({
	args: {},
	handler: async (ctx) => {
		const row = await ctx.db.query("setupCheck").first();
		return row?.clickCount ?? 0;
	},
});

// A `mutation` writes. Each one is automatically a single transaction, so
// there's no BEGIN/COMMIT: if it throws, nothing is saved.
export const increment = mutation({
	args: {},
	handler: async (ctx) => {
		const row = await ctx.db.query("setupCheck").first();
		if (row) {
			await ctx.db.patch("setupCheck", row._id, {
				clickCount: row.clickCount + 1,
			});
		} else {
			await ctx.db.insert("setupCheck", { clickCount: 1 });
		}
	},
});
