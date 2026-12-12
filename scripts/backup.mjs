// Saves the whole database, images included, to backups/repairledger-<date>.zip.
// The database must be running: open the app, or run `npm run dev`.
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const stamp =
	`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` +
	`-${pad(now.getHours())}${pad(now.getMinutes())}`;
const folder = path.join(root, "backups");
const file = path.join(folder, `repairledger-${stamp}.zip`);
mkdirSync(folder, { recursive: true });

const convex = path.join(root, "node_modules", "convex", "bin", "main.js");
const { status } = spawnSync(
	process.execPath,
	[convex, "export", "--include-file-storage", "--path", file],
	{ cwd: root, stdio: "inherit" },
);
process.exit(status ?? 1);
