// Repair Ledger's service worker. It does one thing: when the local server
// isn't running, it shows offline.html instead of the browser's error page.
// That page starts the server and reloads once it answers.
//
// Only page loads are handled, and the network always comes first, so the
// app never sees cached data. Remove this file (and its registration in
// src/components/service-worker.tsx) if the app moves to a hosted server.

const CACHE = "offline-v1";
const OFFLINE_PAGE = "/offline.html";

self.addEventListener("install", (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) =>
				cache.add(new Request(OFFLINE_PAGE, { cache: "reload" })),
			),
	);
	self.skipWaiting();
});

self.addEventListener("activate", (event) => {
	// Drop caches from older versions of this file.
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys
						.filter((key) => key !== CACHE)
						.map((key) => caches.delete(key)),
				),
			)
			.then(() => self.clients.claim()),
	);
});

// Refreshed after a page loads from the server, so edits to offline.html
// arrive without changing this file. Once per worker start is plenty.
let isRefreshed = false;

self.addEventListener("fetch", (event) => {
	if (event.request.mode !== "navigate") return;
	event.respondWith(
		fetch(event.request).then(
			(response) => {
				if (!isRefreshed) {
					isRefreshed = true;
					event.waitUntil(
						caches
							.open(CACHE)
							.then((cache) =>
								cache.add(
									new Request(OFFLINE_PAGE, {
										cache: "reload",
									}),
								),
							)
							.catch(() => {}),
					);
				}
				return response;
			},
			async () => {
				const page = await caches.match(OFFLINE_PAGE);
				return page ?? Response.error();
			},
		),
	);
});
