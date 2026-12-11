import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		include: ["{convex,src}/**/*.test.ts"],
		// Matches the environment Convex runs functions in.
		environment: "edge-runtime",
		// Lets convex-test find the functions in convex/ by itself.
		server: { deps: { inline: ["convex-test"] } },
	},
});
