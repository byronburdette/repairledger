import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	// Hides the idle Next.js badge, which would cover the mobile navigation.
	// Errors still appear.
	devIndicators: false,
	turbopack: {
		rules: {
			"*.css": {
				loaders: ["@tailwindcss/turbopack"],
				as: "*.css",
			},
		},
	},
};

export default nextConfig;
