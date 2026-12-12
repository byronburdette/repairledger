# Repair Ledger

Tracks the expenses, inventory and profit of a tech repair business. It runs on this computer: the database and images are in the `.convex` folder.

## Running it

- Open **Repair Ledger** from the Start menu. It shows "Starting…" while the server starts, then opens by itself. The server stops about 10 seconds after you close the app.
	- It runs the production build, which uses far less memory than `npm run dev` (about 350 MB instead of 1.8 GB).
	- If the code has changed since the last build, it shows "Updating…" and rebuilds first (10–30 seconds). If the build fails, it opens in development mode instead, and `.logs/next.log` says why.
- Or run `npm run dev` and go to http://localhost:3000. Use this while changing the code: pages update as you save.
- The server's output is in `.logs`: `next.log` (web server), `convex.log` (database) and `app-window.log` (when the app's server was started and stopped).

## Backing up

With the app open (or `npm run dev` running):

```sh
npm run backup
```

This saves everything, images included, to `backups/repairledger-<date>-<time>.zip`. The `backups` folder is on the same drive as the app, so copy the file somewhere else too, such as a cloud drive or a USB stick.

## Restoring

With the app open (or `npm run dev` running):

```sh
npm run restore -- backups\repairledger-2026-12-12-1430.zip
```

It lists how many records each table has now and will have after, and asks before changing anything. **Everything in the database is replaced by the backup**, so anything entered since the backup is lost. Make a fresh backup first if you're unsure.

Records keep their IDs, so links between purchases, items, repairs, sales and images still work. A restore takes a few seconds and the open app updates by itself.

## Viewing the data

Convex has its own dashboard, which is like a database client such as DBeaver. It runs on this computer while the database does.

### Opening it

With the app open (or `npm run dev` running), either:

- run `npx convex dashboard` in the project folder, which opens it in the browser, or
- go to the address on the "View the Convex dashboard at…" line in `.logs/convex.log` (usually http://127.0.0.1:6790/). With `npm run dev`, the same line is in the terminal.

It stops when the database does.

### What's where

- **Data:** each table as a spreadsheet. Use **Filter** to narrow it down, and click an ID to open the record it links to.
- **Schema:** every table's fields and indexes (also in [convex/schema.ts](convex/schema.ts)).
- **Functions:** run the app's own queries and mutations with arguments you type in.
- **Files:** the stored images.
- **Logs:** each query and mutation as it runs, including errors.

The tables are `purchase`, `device`, `part`, `tool`, `repair`, `repairPart`, `sale`, `saleItem` and `image`. Money is in cents, so `12500` is $125.00. Dates are `YYYY-MM-DD` text.

### Custom queries (the SQL window)

On the **Data** tab, open the **⋮** menu at the top and choose **Custom query** (or press Ctrl + \` on any tab). Write the query in TypeScript and click **Run Custom Query**. For example, devices that cost more than $100:

```ts
const devices = await ctx.db.query("device").collect();
return devices
	.filter((d) => d.cost > 10000)
	.map((d) => ({ title: d.title, cost: d.cost / 100 }));
```

Custom queries only read, and aren't saved into the app, so they're always safe.

From the terminal, `npx convex data` lists the tables and `npx convex data <table>` prints one.

### Changing data by hand

The app's rules live in its code, not the database. For example, item costs must add up to their purchase's cost, and `updatedTime` is set on every edit. The dashboard can add, edit and delete records, but it skips those rules. Make changes through the app where you can. For a manual fix, run `npm run backup` first so you can undo it with `npm run restore`.

Don't open `.convex/local/default/convex_local_backend.sqlite3` in a SQLite tool. Convex keeps its own format inside it, not your tables, and changing it can corrupt the database.

## Setting it up on another computer

Installing the app from Edge only adds the window and the Start menu entry. The rest is separate:

1. Install [Node.js](https://nodejs.org) (the LTS version).
2. Copy this folder over (without `node_modules`, `.next` and `.convex`), or clone it with git. Then, in the folder, run `npm install`.
3. Run `npm run dev`. The first time, it creates an empty local database.
4. To bring your records across: on the old computer run `npm run backup`, copy the zip over, and on the new one run `npm run restore -- <path to the zip>`.
5. Run `scripts\register-launcher.ps1` once (right-click → Run with PowerShell). This lets the app start its own server. It adds a `repairledger:` link type to Windows for your account only, and needs no admin rights. If you move the folder, run it again. `scripts\register-launcher.ps1 -Remove` undoes it.
6. With `npm run dev` running, open http://localhost:3000 in Edge and choose **Install Repair Ledger** (the icon at the right of the address bar, or ⋯ → Apps).
7. Close the app and stop `npm run dev`. Then open the app from the Start menu. When Edge asks to open the `repairledger` link, tick **Always allow** and choose **Open**.

## For development

See [CLAUDE.md](CLAUDE.md) for commands and conventions, [SPEC.md](SPEC.md) for requirements and [PLAN.md](PLAN.md) for progress.
