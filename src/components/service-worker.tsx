"use client";

import { useEffect } from "react";

// Registers public/sw.js, which shows a "Starting…" page when the local
// server isn't running. Renders nothing.
export function ServiceWorker() {
	// An effect runs after the page is shown, in the browser only, which is
	// where navigator.serviceWorker exists.
	useEffect(() => {
		if ("serviceWorker" in navigator) {
			navigator.serviceWorker.register("/sw.js").catch(() => {
				// Not supported here (an insecure address, say). The app works
				// without it; only the "Starting…" page is missing.
			});
		}
	}, []);
	return null;
}
