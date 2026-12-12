import type { MetadataRoute } from "next";

// The web app manifest: what a browser needs to install Repair Ledger as an
// app with its own window and icon. Next.js serves it at /manifest.webmanifest
// and links it from every page.
export default function manifest(): MetadataRoute.Manifest {
	return {
		id: "/",
		name: "Repair Ledger",
		short_name: "Repair Ledger",
		description:
			"Expenses, inventory and profit for a tech repair business",
		start_url: "/",
		scope: "/",
		display: "standalone", // its own window, without the browser's bars
		// Opening the app or one of its shortcuts while it's already open
		// reuses that window and goes to the page, instead of opening another.
		launch_handler: { client_mode: ["navigate-existing", "auto"] },
		background_color: "#ffffff", // shown while the app starts
		theme_color: "#ffffff",
		icons: [
			{
				src: "/icons/icon-192.png",
				sizes: "192x192",
				type: "image/png",
				purpose: "any",
			},
			{
				src: "/icons/icon-512.png",
				sizes: "512x512",
				type: "image/png",
				purpose: "any",
			},
			// Full-bleed, with the wrench inside the middle 80%, so phones can
			// crop it to a circle or squircle.
			{
				src: "/icons/maskable-512.png",
				sizes: "512x512",
				type: "image/png",
				purpose: "maskable",
			},
		],
		// Right-click the app's icon (or long-press on a phone) for these.
		shortcuts: [
			{ name: "Add purchase", url: "/purchases/new" },
			{ name: "Add sale", url: "/sales/new" },
			{ name: "Inventory", url: "/inventory" },
		],
	};
}
