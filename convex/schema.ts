import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// A Convex schema is like your CREATE TABLE statements, but there are no
// migration scripts: saving this file pushes it to the running deployment.
export default defineSchema({
	// Temporary: proves the app and database are connected. Step 4 replaces it.
	setupCheck: defineTable({ clickCount: v.number() }),
});
