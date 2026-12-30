# Repair Ledger: Build Plan

Status: **approved 2026-12-09**. All 18 steps done.

## Where things stand (2026-12-29)

- **Done:** all 18 steps, plus the extras in the session notes below (self-starting server for the installed app, production mode, backups, error pages, README).
- **Location:** moved on 2026-12-29 from `D:\webapps\repairledger` to `D:\projects\repairledger`. The `repairledger:` link was re-registered for the new folder (`scripts\register-launcher.ps1`). Claude Code's conversation history was copied to the new folder's project slot, so `claude --resume` there shows the build conversation.
- **GitHub:** `origin` is `github.com/byronburdette/repairledger`. Push only when asked.
- **Next:** nothing planned. The user brings requests. Hosting is a later idea: see "Known limits" below.
- **Running it:** the user opens the installed app from the Start menu, which starts the production server (`scripts/app-server.ps1`, `scripts/app-start.mjs`). `npm run dev` is for development.
- **Testing in a browser:** copy `src`, `convex`, `public`, `scripts` and the root config files (with `node_modules`) to a scratch folder. Run `CONVEX_AGENT_MODE=anonymous npx convex dev` there: a folder without `.convex` gets a new empty deployment. If its ports clash with another copy, edit `.convex/local/default/config.json`. Then run `npx next dev -p 3100`. The user's ports are 3000, 3210 and 3211. More tips are in the step 18 notes.

[SPEC.md](SPEC.md) says what to build. This file tracks the order and progress. Each step ends with something to test, a tick here, a line under "Session notes" if a later session needs to know something, and a commit.

## Libraries

| Library | Why |
| --- | --- |
| React Hook Form + Zod | The purchase and sale forms have repeating rows, live totals and validation that blocks saving. |
| Recharts, through shadcn/ui's chart component | Dashboard charts that match the theme. |
| Sonner, through shadcn/ui | Short "saved" and error messages. |
| next-themes | Remembers the theme chosen with the in-app switch and applies it without a flash. |
| Vitest + convex-test | Automated tests for the money and integrity rules, where a quiet bug would do the most harm. |
| prettier-plugin-tailwindcss | Keeps Tailwind classes in a consistent order. |

No library is needed for the PWA manifest (built into Next.js), CSV export or dates (stored as `YYYY-MM-DD` text).

## Steps

### Foundation

- [x] **1. Project rules.** Apply the approved changes to SPEC.md, create CLAUDE.md, and start the git repository.
	- Test: read both files.
- [x] **2. App skeleton.** Next.js, TypeScript, Tailwind, shadcn/ui and Prettier (tabs, width 4), with a local Convex deployment.
	- Test: the app opens and shows a value read live from Convex.
- [x] **3. Layout.** Navigation for the five main views (sidebar on desktop, bottom bar on mobile), with light and dark themes.
	- Test: move between the empty pages at desktop and phone widths.
- [x] **4. Schema and money helpers.** All tables and indexes, plus dollar/cent conversion, even splits and proportional splits, with tests.
	- Test: `npm test` passes, including $10.00 across 3 = $3.34, $3.33, $3.33.

### Purchases and inventory

- [x] **5. Add a purchase.** Entry form with the consumable flag, item groups and running "remaining" amount, saved in one transaction.
	- Test: save a mixed purchase and a consumable one, and confirm a mismatched total can't be saved.
- [x] **6. Purchase list and detail.** List with derived summaries, and a detail page showing every item.
	- Test: the purchases from step 5 show the right summaries.
- [x] **7. Edit a purchase.** Edit the purchase and its items, add or remove items, and apply a cost difference to an item I choose. Delete a purchase.
	- Test: change one item's cost, see the save blocked, then fix it with one click.
- [x] **8. Inventory.** Filterable list of available devices, parts and tools, plus setting a dispose date.
	- Test: filter by type, then dispose of an item and see it leave the list.
- [x] **9. Images.** Upload, view and delete receipts and device photos.
	- Test: add a receipt and a device photo, including from a phone-sized window.

### Repairs and sales

- [x] **10. Repairs.** Create and delete a repair, add and remove parts, notes and images, and see its cost. Status shows Pending for now.
	- Test: the device and its parts leave the available list, and return when the repair is deleted.
- [x] **11. Create a sale.** Form with all five line types, fees, shipping and an optional sale date.
	- Test: make a sale with several line types and confirm its items no longer appear in the pickers.
- [x] **12. Sale list and editing.** Listed vs. sold, line details, mark as sold, edit and delete.
	- Test: list a repair, mark it sold, then delete the sale and see the items come back.
- [x] **13. Repair status and profit.** Derived Pending/Listed/Sold status and filter, with profit on the detail page.
	- Test: check one repair's profit by hand.

### Reporting and finish

- [x] **14. Dashboard figures.** Every total in the spec, plus profit per repair and scrap device results.
	- Test: compare against a small worked example with known answers.
- [x] **15. Dashboard charts.** Revenue by line type, and profit over time.
	- Test: the charts match the figures from step 14.
- [x] **16. Yearly export.** CSVs of purchases, sales and year-end inventory for a chosen year.
	- Test: open them in a spreadsheet, and confirm an item bought in one year and sold in the next is in the first year's inventory.
- [x] **17. Installable app.** Manifest and icons.
	- Test: install it from the browser on desktop. Phone installation is tested after hosting (see below).
- [x] **18. Backup and final pass.** Document and try a Convex export and restore, then check every view for mobile layout, empty states and errors.
	- Test: restore a backup into a clean deployment.

## Known limits while running locally

- **Phone access:** browsers only offer a full app install over HTTPS or on `localhost`, so a phone can't properly install the app from this PC's local address. The manifest and icons will be ready for when it's hosted.
- **Before hosting:** the app has no login, so anyone with the URL could read and change the data. Add sign-in before deploying.

## Session notes

- Planning (2026-12-09): the PC has Node 26.15, npm 11.21 and Git 2.56. pnpm isn't installed, so the project uses npm.
- Step 1: the spec review is finished and its approved changes are in SPEC.md. Considered and rejected: a note on parts, and tracking harvested parts used in repairs.
- Step 2:
	- `npm run dev` starts both Convex and Next.js. The Convex deployment is anonymous (no account), so in a non-interactive shell its first setup needs `CONVEX_AGENT_MODE=anonymous`.
	- **All app data is in `.convex/local/` in this folder**, which git ignores. Never delete it or run `git clean -x`.
	- The scaffold's `cacheComponents` and `partialPrefetching` flags were removed, since data arrives live from Convex in client components.
	- The `cn` package is shadcn's own replacement for `clsx` + `tailwind-merge`.
	- On Windows, stopping an agent's background `npm run dev` leaves its node and `convex-local-backend` processes running. Stop them too, or the ports stay taken.
- Step 3:
	- Navigation links are in `src/components/app-nav.tsx`. Each page starts with `PageHeader` (its `actions` prop takes buttons such as "Add purchase") and uses `EmptyState` for empty lists.
	- The theme switch (Device, Light, Dark) is at the bottom of the sidebar on desktop and in `PageHeader` on phones. Theme colors are in `src/app/globals.css`.
- Step 4:
	- Money functions are in `convex/lib/money.ts`, shared by the app (`@convex/lib/money`) and the Convex functions. `splitByPrice` gives $0 lines no share unless every line is $0.
	- The `deviceType` and `market` validators are exported from `convex/schema.ts`. Form options can come from their `members`.
	- The schema can't check unique links, missing rows, blank scrap notes, date formats or whole cents. Mutations must (`assertCents` covers the last one).
	- Tests use `convexTest(schema)` with no `modules` argument, which relies on the `inline` setting in `vitest.config.mts`.
	- An unused `setupCheck` table from step 2 is still in the local database. It's harmless and can be deleted from the Convex dashboard.
- Step 5:
	- `purchase.create` takes item groups and makes the rows. Shared checks (dates, links, required text) are in `convex/lib/validate.ts`. Throw `ConvexError` for messages the user should see.
	- Form pattern to reuse: a Zod schema turns input text into saved values (`purchase-schema.ts`), `FormField` wraps each input, and `errorMessage` feeds a Sonner toast.
	- A purchase is limited to 500 units (`maxUnits`).
	- `npm test` goes through `scripts/test.mjs`, because Vitest fails with "reading 'config'" when the terminal's folder is `d:\` instead of `D:\`.
	- For browser tests that save data, use a copy of the project with its own `.convex` folder and ports. Never save test data in the real database.
- Step 6:
	- `purchase.get` takes the ID as plain text from the URL and returns null if there's no such purchase. Reuse this pattern for repair and sale pages.
	- `purchase.list` reads each item table once and counts in code. Convex allows 4,096 lookups and 32,000 rows per query, so avoid per-row lookups in lists and dashboard totals.
	- The detail page links an item to its repair ("In a repair"). Step 11 can do the same for listed and sold items, which show as "Not available" until then.
	- Vitest now also runs `*.test.ts` files in `src`. They use relative imports, since the `@/` alias isn't set up for tests.
- Step 7:
	- Adding and editing share `src/app/purchases/_form/` (the underscore keeps it out of the routes). `PurchaseForm` takes starting values and an `onSave` function. Saved items are the `items` list, new ones are `groups`.
	- `purchase.update` needs every saved item to be either in `items` or `removedIds`. Otherwise it refuses, so an item added in another tab can't be deleted by accident.
	- `convex/lib/dependents.ts` has the "can this be deleted?" checks for devices, parts and tools. Reuse and extend it in later steps.
	- Deleting is blocked by device photos and purchase receipts too, so those have to be deleted first.
	- `updatedTime` is only set on rows that really changed.
	- Purchase dates are checked against dispose dates (`checkDisposeDates`) and sale dates (`checkSaleDates`) in `purchase.ts`.
	- When adding shadcn components, answer "no" to overwriting existing ones, since some are customized.
	- Added after step 7: with a single item, typing the total cost fills in the item's cost (`copyCostToOnlyItem` in `purchase-form.tsx`). Adding a second item to a new purchase clears the first one's copied cost.
	- Added after step 12: typing the purchase title fills in the first item's title the same way (`copyTitleToFirstItem`).
- Step 8:
	- `convex/lib/item.ts` has `itemRef` (an item type plus its ID, for functions that take any kind of item), `getItem` and `patchItem`. Use `patchItem` to change `isAvailable` in steps 10 to 12.
	- `inventory.listAvailable` returns all three kinds of item with their purchase, and can feed the repair and sale pickers.
	- Disposing needs an available item, so steps 10 and 11 must refuse unavailable ones. The exception is scrap lines, which a disposed scrap device still accepts.
	- Inventory filters run in the browser and reset when you leave the page. The total above the list is the cost of the items shown, not the spec's inventory value.
- Step 9:
	- `image.add` takes the file's bytes and saves the file and its row in one transaction, instead of the usual upload URL. Convex limits a call to 16 MB, so images are limited to 10 MB (`convex/lib/image.ts`).
	- `ImageGallery` (`src/components/images/`) takes an `owner`: a device, repair or purchase. The repair page uses it too.
	- Original files are stored at full size, including for thumbnails. Receipts must be images, so a PDF needs a screenshot.
- Step 10:
	- `ItemPicker` (`src/components/item-picker.tsx`) is a searchable list with a button per item. It's ready for the sale form. `filterItems` moved to `src/lib/`.
	- Shared pieces for detail pages are in `src/components/`: `BackLink`, `DeleteButton`, `Fact` and `TextLink`.
	- `repairCost` is in `convex/lib/repair.ts`. "Pending" is fixed text in `repair-list.tsx` and `repair-detail.tsx` until step 13.
	- Steps 11 and 12 have to keep a sold or listed repair out of the sale picker by looking for its `saleItem` row, because repairs have no `isAvailable`.
	- Parts can still be added to or removed from a repair that's in a sale. Decide in step 12 whether a sold repair should be locked.
	- Convex file names can't contain hyphens (`lib/photos.ts`, not `lib/image-count.ts`). Tests and typecheck don't catch it, only a running deployment does.
	- Added after step 10: the inventory's Status filter also shows items in a repair (`inventory.listInRepair`), each linking to its repair. Once sales exist, it should leave out repairs that are sold, since their items have left inventory.
- Step 11:
	- `sale.create` takes lines of five kinds (`lineType`). Device, part and tool lines make their item unavailable. Repair and scrap lines don't change availability: a repair's items are already unavailable, and a scrap device stays available for more scrap lines.
	- A repair is "in a sale" when it has a `saleItem` row (`repairLines` in `convex/lib/sale.ts`). A scrap device can't take scrap lines once a device line in another sale sells it whole.
	- `sale.options` lists repairs and scrap devices for the sale form. Devices, parts and tools come from `inventory.listAvailable`.
	- `costShares` in `convex/lib/sale.ts` splits fees and shipping by price. The form shows each line's share, and the dashboard should use the same function.
	- `ItemPicker` now takes a `describe` function, so it can list anything. `describeInventoryItem` does it for inventory rows.
	- Inventory has a Listed status (`inventory.listListed`), and "In a repair" leaves out repairs that are in a sale. Listed items say "Listed" without a link until step 12 adds sale pages.
	- `sale-list.tsx` is basic: date or Listed, number of items, market and total.
	- In `q.eq("saleDate", undefined)`, an index can match a missing field. It's used to find listed sales.
- Step 12:
	- `sale.get`, `sale.update`, `sale.markSold` and `sale.remove` are in `convex/sale.ts`. `update` works like `purchase.update`: every saved line must be either kept or removed. Removing a device, part or tool line, or deleting the sale, makes the item available again.
	- `lineLink` turns a `saleItem` row into its `lineType` and item ID. `lineInfo` loads what a line sells, with its cost and latest purchase date.
	- A sold repair's parts can still change (decided in this step). The repair page warns that it's sold, asks before removing a part, and `repair.addPart` refuses a part bought after the sale date.
	- `repair.list` returns `status` (pending, listed or sold) and `saleId`, and `repair.get` returns `sale`. Step 13 still needs the status filter and the profit.
	- `purchase.get` returns `sale` for items sold as is, and the purchase page links to it. Inventory's Listed rows link to their sale.
	- The sale form's lines have an optional `saleItemId`, and the schema's output keeps it beside each line, so the edit page can tell kept lines from new ones.
	- `lineName` and `saleName` (`src/lib/sale-names.ts`) name lines and sales; a scrap line is "Camera from Broken Pixel".
	- `PageHeader` now wraps its buttons onto a second line when the title would get too narrow.
- Step 13:
	- `repair.list` and `repair.get` return `status`, `sale` (`{_id, saleDate, price, share}` or null) and `profit`. `saleResult` in `convex/repair.ts` works them out.
	- `lineShares` (`convex/lib/sale.ts`) gives each line's share of fees and shipping by line ID. It needs all of the sale's lines in the order they were added: `linesOfSale` reads them by index, and a whole-table read without an index comes in the same order. The dashboard should use it too.
	- `repairProfit` is in `convex/lib/repair.ts`. A listed repair shows its expected profit at the listed price. Only sold repairs should count in dashboard totals (SPEC: sales figures count only sales with a saleDate).
	- The repairs list filters by status in the browser.
- Step 14:
	- `computeFigures(tables, asOf)` in `convex/lib/figures.ts` works out every dashboard figure from whole tables. It's a plain function, so step 16 can reuse it for year-end inventory value (pass `YYYY-12-31`). `loadTables` reads the tables.
	- `dashboard.figures({ asOf })` takes the date from the browser, because "today" depends on the user's time zone. Purchases, sales and disposals dated after `asOf` are left out.
	- The worked example in `convex/dashboard.test.ts` has every answer worked out by hand in comments. Step 15's charts should match it.
	- `lineLink` moved to `convex/lib/sale.ts`.
	- Inventory value uses the current repairPart rows: a part taken out of a repair after it sold counts as in stock again.
	- Reading whole tables runs into Convex's per-query limits (32,000 rows) after many years of records. That's far off for one shop.
- Step 15:
	- Recharts 3.8 came in with `npx shadcn add chart` (`src/components/ui/chart.tsx`). `--chart-1` in `globals.css` is the dataviz palette's blue (`#257de0` light, `#338ced` dark), checked with the skill's validator against the card colors.
	- `dashboard.history({ asOf })` runs `computeFigures` at the end of each month from the first purchase (`profitHistory`, `monthEnds` in `convex/lib/figures.ts`). The last point is `asOf`, so the chart ends on the dashboard's profit. A test checks this.
	- The profit chart works out its own round y-axis ticks (`niceTicks` in `src/lib/chart-ticks.ts`), because Recharts picked steps like $55 from cent values. "Show as a table" gives the same numbers.
	- Revenue by type is a plain HTML bar list, not Recharts: five rows, each with its name, amount and share above a bar.
	- Large standalone numbers (profit, tiles) use proportional digits; `tabular-nums` is for columns and axes.
- Step 16:
	- The Export page (`/export`) is linked from the dashboard's header, not the nav. `report.years` lists years with records; `report.year({ year })` returns the summary and the rows for the three files.
	- `analyze` in `convex/lib/figures.ts` is `computeFigures` plus the rows behind it (`stock`, `soldLines`, `shares`). The dashboard query still sends only the figures.
	- The browser builds the CSVs (`src/lib/csv.ts`): amounts as plain numbers (`12.50`), a Total row, CRLF endings and a UTF-8 BOM for Excel. Text starting with `=`, `+`, `-` or `@` gets a leading `'` so a spreadsheet can't run it as a formula.
	- The sales file has one row per sold line, with its share of fees and shipping, so its Net column adds up exactly.
- Step 17:
	- `src/app/manifest.ts` is the web app manifest, with shortcuts to Add purchase, Add sale and Inventory. Icons: `public/icons/` (192, 512 and a maskable 512), `src/app/icon.svg` for the browser tab (it replaced Next's `favicon.ico`) and `src/app/apple-icon.png`.
	- The icons are a white Lucide wrench on the app's blue (`#145ec1`, which is `--primary` in light mode). They were drawn as SVG and rendered to PNG with Playwright in the scratchpad, so no image library was added. To change them, edit the SVG and render again at the same sizes.
	- The title bar colour follows the system's light or dark mode (`viewport.themeColor`), not the in-app theme switch.
	- Edge's `Page.getInstallabilityErrors` reports no errors on localhost. Playwright's default context is private browsing, which always reports `in-incognito`; use a persistent profile to check.
	- The installed app is a window onto `http://localhost:3000`, so `npm run dev` must be running for it to open.
	- Added after step 17: `launch_handler` (`navigate-existing`) makes shortcuts reuse the open window. Edge only applies manifest changes to an installed app after reinstalling it, or eventually by itself.
	- Added after step 17, the self-starting server:
		- `public/sw.js` is a service worker that only handles page loads, network first. When the server is down it serves `public/offline.html`, which is cached at install and refreshed after an online page load. `src/components/service-worker.tsx` registers it.
		- `offline.html` opens `repairledger:start` once the page has loaded, at most once a minute, then checks `/manifest.webmanifest` every second and reloads when the server answers. After 15 seconds it shows a Start server button.
		- `scripts/register-launcher.ps1` registers the `repairledger:` link type for the current Windows user (`-Remove` takes it out). It runs `scripts/app-server.vbs`, which runs `scripts/app-server.ps1` hidden.
		- `app-server.ps1` exits if port 3000 is already in use. Otherwise it runs `npx convex dev` and `node scripts/app-start.mjs` as two hidden programs, logging to `.logs/convex.log` and `.logs/next.log`, and stops them (`taskkill /T`) 10 seconds after no window titled "Repair Ledger - …" or just "Repair Ledger" is open. Installed Edge apps title their window "<app name> - <page title>", but drop the prefix when the page title is the app name (the dashboard), which first made the server stop every ~30 seconds. `.logs/app-window.log` records each start and stop, with the open "Repair" window titles when it decides the app is closed. It doesn't use `npm run dev` because `convex dev --start` starts Next.js detached, which on Windows gives it its own console window.
		- Edge installs the app as a Windows app package (`pwahelper.exe`), so its own Start menu entry can't be pointed at a script. That's why the page starts the server instead of a shortcut.
		- Tested on the isolated copy with parameters (`-ProjectDir`, `-Port`, `-Commands`, `-WindowPattern`) and a stand-in window. The real `npm run dev` started this way is tested by the user.
		- Before hosting: remove the service worker registration, `sw.js`, `offline.html`, the `scripts/app-server.*` files, and run `register-launcher.ps1 -Remove`.
- Step 18, part 1 (backup):
	- `npm run backup` (`scripts/backup.mjs`) runs `convex export --include-file-storage` into `backups/repairledger-YYYY-MM-DD-HHmm.zip` (git-ignored). `npm run restore -- <zip>` runs `convex import --replace-all`, which shows a before/after count per table and asks to confirm. Both need the local backend running; without it Convex says "Local backend isn't running".
	- Tested on the isolated copy: exported it (15 images, 206 documents), restored into a brand-new deployment in a third folder (`scratchpad/restoreapp`, its own `.convex`, port 3214), exported that, and all 36 files in the two ZIPs were byte-identical, so IDs, `_creationTime` and images survive. Restoring over existing data with `--yes` also worked.
	- A new folder with `CONVEX_AGENT_MODE=anonymous` gets its own deployment in its own `.convex/local/default`, on the next free ports.
	- `README.md` has the backup, restore and new-computer steps.
- Step 18, part 2 (final pass):
	- Swept every page (lists, forms, detail and edit pages, bad IDs, an unknown address) at 320, 390 and 1280px, with test data and with an empty database (`scratchpad/pw/sweep.cjs`): no sideways overflow and no console errors. Screenshots checked by eye, including dark mode.
	- Added `src/app/not-found.tsx` (unknown addresses, status 404, inside the layout) and `src/app/error.tsx` (a page that crashes, including a Convex query that throws, with Try again). This Next.js version passes `error: unknown` and `retry` to `error.tsx`; `reset` is the old name and doesn't re-fetch.
	- `src/components/connection-notice.tsx`: after 3 seconds without a connection to Convex (`useConvexConnectionState`), an amber notice above the page says the database can't be reached. Convex keeps showing the last results and queues changes until it reconnects, so without it a save just seems to hang. Tested by stopping a test backend: it appeared after ~3s and went away by itself when the backend was back.
	- Error tests used a query made to throw in the empty copy only, then put back.
	- Testing tips: two `next dev` can't run in the same folder at once. Turbopack won't resolve `node_modules` through a junction outside the project folder, so to point a copy's web server at another database, override `NEXT_PUBLIC_CONVEX_URL` in the environment instead. `TaskStop` on `npx next dev` can leave `start-server.js` running; stop it by command line.
- After step 18, production mode for the launcher:
	- Measured on the test copy with the same pages loaded: `next dev` used ~1,600 MB for the web server (1.8 GB in all); `next start` ~105 MB (~310–370 MB in all, mostly Convex). The launcher now runs the production build; `npm run dev` is unchanged for development.
	- `scripts/app-start.mjs <port>` compares the newest modification time in `src`, `public`, `convex`, `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json` and `.env.local` against `.next/BUILD_ID`. If newer, it runs `next build` while a stand-in HTTP server on the same port answers `/launcher-status` with `{"state":"updating"}`, serves `offline.html` to page loads and 503 to everything else. Then `next start`. If the build fails, `next dev`.
	- `offline.html` polls `/launcher-status` alongside the manifest and switches to "Updating Repair Ledger…" (and keeps the 15-second help hidden).
	- `convex dev` doesn't rewrite `convex/_generated` when nothing changed, so it doesn't cause a rebuild on every start.
	- Tested on the isolated copy: changed code → "Updating…" then the dashboard (~10s); no change → straight in (~2s); a type error → build fails, opens with `next dev`. All stopped when the stand-in window closed.
	- Caution: `npm run build` (part of the pre-commit checks) writes the same `.next` folder that the launcher's `next start` serves. Don't run it while the app is open from the Start menu (check what's on port 3000 first).
	- The installed app's cached `offline.html` updates after the first online page load, so the first update after this change may still show "Starting…".
