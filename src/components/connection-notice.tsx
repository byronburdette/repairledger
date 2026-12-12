"use client";

import { useConvexConnectionState } from "convex/react";
import { useEffect, useState } from "react";

// How long the connection can be down before saying so. Short drops, such as
// the first connect on page load, go unnoticed.
const DELAY_MS = 3000;

// Says so when the database can't be reached. Pages keep showing what they
// last loaded, and Convex holds on to changes and sends them once it's back,
// so without this a save would just seem to hang.
export function ConnectionNotice() {
	const { isWebSocketConnected, inflightMutations } =
		useConvexConnectionState();
	const [isDownLong, setIsDownLong] = useState(false);

	// React pattern: an "effect" runs after rendering, for work outside
	// React, like timers. The function it returns cleans up, and runs before
	// the effect runs again (here, whenever the connection changes).
	useEffect(() => {
		if (isWebSocketConnected) return;
		const timer = setTimeout(() => setIsDownLong(true), DELAY_MS);
		return () => {
			clearTimeout(timer);
			setIsDownLong(false);
		};
	}, [isWebSocketConnected]);

	if (isWebSocketConnected || !isDownLong) return null;
	return (
		<p
			role="status"
			className="mb-6 rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm"
		>
			Can&apos;t reach the database. Is the server running? This page
			shows what was last loaded
			{inflightMutations > 0
				? ", and your changes will be saved once it's back."
				: ". It updates by itself once the database is back."}
		</p>
	);
}
