// Starts the web server for the installed app (scripts/app-server.ps1 runs
// it). It runs the production build, which needs far less memory than
// `next dev`, and rebuilds first if anything the build depends on changed.
//
// While it rebuilds, a small stand-in server answers on the app's port, so
// the "Starting…" page (public/offline.html) can say the app is updating.
// If the build fails, it falls back to `next dev` so the app still opens.
import { spawn } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
const port = Number(process.argv[2] ?? 3000);
const next = path.join(root, "node_modules", "next", "dist", "bin", "next");

// Everything `next build` reads. Folders are searched all the way down.
const inputs = [
	"src",
	"public",
	"convex",
	"package.json",
	"package-lock.json",
	"next.config.ts",
	"tsconfig.json",
	".env.local",
];

function newestChange(target) {
	let stats;
	try {
		stats = statSync(target);
	} catch {
		return 0;
	}
	if (!stats.isDirectory()) return stats.mtimeMs;
	let newest = stats.mtimeMs;
	for (const entry of readdirSync(target)) {
		newest = Math.max(newest, newestChange(path.join(target, entry)));
	}
	return newest;
}

function builtAt() {
	try {
		return statSync(path.join(root, ".next", "BUILD_ID")).mtimeMs;
	} catch {
		return 0;
	}
}

function log(message) {
	console.log(`[app-start] ${new Date().toLocaleTimeString()} ${message}`);
}

// Answers while the build runs: the status for offline.html, the page itself
// for page loads, and "not ready" for anything else.
function startStandIn() {
	const page = readFileSync(path.join(root, "public", "offline.html"));
	const server = createServer((request, response) => {
		if (request.url === "/launcher-status") {
			response.writeHead(200, {
				"Content-Type": "application/json",
				"Cache-Control": "no-store",
			});
			response.end(JSON.stringify({ state: "updating" }));
		} else if (request.headers.accept?.includes("text/html")) {
			response.writeHead(200, {
				"Content-Type": "text/html; charset=utf-8",
				"Cache-Control": "no-store",
			});
			response.end(page);
		} else {
			response.writeHead(503, { "Cache-Control": "no-store" });
			response.end();
		}
	});
	server.listen(port);
	return server;
}

function run(args) {
	// Ctrl+C or taskkill on this process stops the child too, because it
	// isn't detached.
	const child = spawn(process.execPath, [next, ...args], {
		cwd: root,
		stdio: "inherit",
	});
	child.on("exit", (code) => process.exit(code ?? 1));
}

const newest = Math.max(
	...inputs.map((input) => newestChange(path.join(root, input))),
);
const built = builtAt();

if (built >= newest) {
	log("build is up to date");
	run(["start", "-p", String(port)]);
} else {
	log(
		built
			? "files changed since the last build; rebuilding"
			: "no build yet; building",
	);
	const standIn = startStandIn();
	// Not spawnSync: that would freeze this process, and the stand-in with it.
	const build = spawn(process.execPath, [next, "build"], {
		cwd: root,
		stdio: "inherit",
	});
	const status = await new Promise((resolve) => build.on("exit", resolve));
	standIn.closeAllConnections();
	await new Promise((resolve) => standIn.close(resolve));
	if (status === 0) {
		log("build finished");
		run(["start", "-p", String(port)]);
	} else {
		log("build failed; starting in development mode instead");
		run(["dev", "-p", String(port)]);
	}
}
