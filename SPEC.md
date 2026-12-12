# Repair Ledger — Claude Code Build Prompt

Dec 8, 2026 · @Byron

## Project

I buy broken tech on eBay and Facebook Marketplace, repair it, and resell it. Build me a web app to track the expenses, inventory and profit of my repair business.

## Technical requirements

- Next.js with TypeScript. I know JS/TS and want to learn React, so briefly explain React patterns as you use them.
- Convex for the database and file storage (images), running as a local deployment for now. I'll move to Convex cloud when I host the front end on Vercel later. I know SQL well, so when a Convex concept differs from how I'd do it in SQL, briefly point that out.
- Tailwind CSS and shadcn/ui. Slick, modern, mobile-friendly UI.
- Installable as an app from the browser (PWA manifest and icons) on both desktop and mobile
	- Opening a shortcut while the app is open reuses its window.
	- While it runs locally, opening the installed app starts the server if it's off: the app shows a "Starting…" page, starts the server through a `repairledger:` link, and reloads by itself once it's up. It runs the production build, rebuilding first (with an "Updating…" page) when the code has changed. The server stops shortly after the app's window closes. A server started by hand is never stopped. This is local-only and comes out when the app is hosted.
- Backups: `npm run backup` saves the whole database, images included, to a dated ZIP in `backups/`, and `npm run restore` puts one back. README.md explains both.
- Errors: unknown addresses get a "Page not found" page, a page that fails shows the error with a Try again button, and a notice says when the database can't be reached.
- Single user (just me). Runs locally for now. Don't build any hosting features yet.
- Suggest any other libraries (forms, charts, etc.) and explain why before building.
- use prettier. I want to use tabs instead of spaces. I want tabWidth=4

## Data model

Use this schema. Convex adds `_id` and `_creationTime` to every table automatically. Table and field names are camelCase, and table names are singular. `updatedTime` is a timestamp set on every edit.

**Money:** all money amounts are stored as integer cents and entered and displayed as dollars (2 decimal places). Conversions must be exact, with no floating-point errors: convert with rounding (for example `Math.round(dollars * 100)`), never truncation, and limit inputs to 2 decimal places. Field naming convention: `cost` = money spent, `price` = money received.

```typescript
// ENUMS
deviceType: "phone" | "laptop" | "console" |  "controller" | "cpu" | "motherboard" | "gpu" | "other"
market:     "ebay" | "facebook" | "amazon" | "local" | "other"

purchase {
  title: string
  market: market
  seller?: string
  listingUrl?: string
  cost: number           // total paid incl. shipping/tax
  isConsumable: boolean  // true = overhead, no item rows
  purchaseDate: string   // YYYY-MM-DD
  updatedTime?: number
}

device {
  purchaseId: Id<"purchase">
  type: deviceType
  title: string
  cost: number           // this unit's share of the purchase
  isAvailable: boolean
  isScrap: boolean
  disposeDate?: string   // YYYY-MM-DD, set when trashed or donated
  note?: string
  updatedTime?: number
}

part {
  purchaseId: Id<"purchase">
  title: string
  cost: number
  isAvailable: boolean
  disposeDate?: string
  updatedTime?: number
}

tool {
  purchaseId: Id<"purchase">
  title: string
  cost: number
  isAvailable: boolean
  disposeDate?: string
  note?: string
  updatedTime?: number
}

repair {
  deviceId: Id<"device"> // unique
  note?: string
  updatedTime?: number
}

repairPart {
  repairId: Id<"repair">
  partId: Id<"part">     // unique
}

sale {
  market: market
  customer?: string
  fees: number
  shippingCost: number
  saleDate?: string      // empty = listed, set = sold
  updatedTime?: number
}

saleItem {
  saleId: Id<"sale">
  // exactly one of:
  repairId?: Id<"repair">
  deviceId?: Id<"device">
  partId?: Id<"part">
  toolId?: Id<"tool">
  scrapDeviceId?: Id<"device">  // a part harvested from this device
  price: number          // incl. shipping the buyer paid, excl. sales tax the marketplace collects
  note?: string          // required for scrap lines
}

image {
  storageId: Id<"_storage">
  // exactly one of:
  deviceId?: Id<"device">
  repairId?: Id<"repair">
  purchaseId?: Id<"purchase">  // receipts
  note?: string
}
```

## Business rules

### Entering a purchase

- I enter the purchase's title, market, seller, listing URL, total cost and purchase date.
- I either flag it as **consumable** (saved as overhead, no item rows generated) or add one or more **item groups**.
- Each group has a type (device, part or tool), a title, a quantity and a group cost. Device and tool groups also take an optional note (parts have no note). Device groups also take a device type and an isScrap flag.
- Saving creates one row per unit in the matching table, all in one transaction. A group's cost is split evenly across its units, with any leftover cents given to the first rows (for example, $10.00 across 3 units = $3.34, $3.33, $3.33). Each row's cost stays editable afterward.
- The form shows a running "remaining" amount, and saving is blocked until all group costs add up exactly to the purchase cost. Later edits to item costs must also keep that total exact: when an edit breaks it, block the save and show the difference, with a one-click option to apply that difference to another item from the same purchase that I choose. Never rebalance costs silently. The same rule applies when the purchase's own cost changes or an item is added or removed. No item cost can go below $0.
- While a purchase has a single item (or item group), typing the purchase cost fills in that item's cost too, so it isn't entered twice. This happens only while the two match or the item's cost is blank, so a different cost I entered is never overwritten.
- Typing the purchase title fills in the first item's title too, while that title is blank or still matches. A title I gave the item myself is never overwritten.
- A purchase stores no type or unit count; the purchase list shows a summary derived from its rows (for example, "2 devices, 3 parts").

### Creating a sale

- I create a sale, then add any number of lines. Each line has a price and picks exactly one of: a repair (the repaired device, with its parts carried along through repairPart), an available device, part or tool sold as is, or a scrap line (a scrap device plus a note naming the part I pulled from it).
- Pickers only show available items, so nothing can be sold twice.
- The sale also takes market, customer, fees, shipping cost and an optional sale date. No sale date means the items are listed; a sale date means sold.
- A sale date can't be before the purchase date of anything in the sale, and a purchase date can't be moved past the sale date of anything in it.
- Sale total = sum of its line prices. Fees and shipping are split across lines in proportion to price, calculated and never stored. Shares are rounded to whole cents that add up exactly, with leftover cents going to the first lines. If every line price is $0, the split is even.

### Repairs

- A device has at most one repair. Starting a repair makes the device unavailable, so it can't be sold as is while it has one.
- Deleting a repair makes its device and parts available again.

### Scrap devices

- Scrap lines don't make the device unavailable, so one scrap device can have many scrap lines.
- A scrap device can be sold whole as a device line at any time, even after scrap lines. That sale makes it unavailable and ends its life.
- A scrap device can be repaired only after unmarking isScrap, and isScrap can be unmarked only if the device has no scrap lines.
- Harvested parts used in my own repairs aren't tracked. I mention them in the repair note when it matters.

### Disposal

- I set disposeDate on a device, part or tool when I trash or donate it. Setting it makes the item unavailable.
- Only an available item can be disposed of, and not before its purchase date. Undoing it makes the item available again.
- A disposed scrap device still accepts scrap lines, since I may have kept parts from it.

### Integrity

- saleItem and image each require exactly one link ID. Enforce both rules in the schema with union types.
- Scrap lines require a note.
- A part can appear in only one repairPart row. A repair, device, part or tool can be sold in only one saleItem row (scrap lines, which use scrapDeviceId, are the exception).
- isAvailable only controls what shows in selection lists. It flips to false automatically when an item is sold through a saleItem row, added to a repairPart row, put under repair or disposed of, and back to true if that is undone. Scrap lines don't change it.
- Deletes are blocked while something depends on the row (for example, a purchase with a sold item). Deleting an image also deletes its stored file.
- Derived repair status: no sale = Pending; in a sale with no sale date = Listed; in a sale with a sale date = Sold.
- A sale can be edited or deleted at any time. Removing a line or deleting the sale makes a device, part or tool sold as is available again, and puts a repair back to Pending.
- A sold repair's parts can still be added or removed. Its page warns that it has been sold, removing a part asks first, and a part bought after the sale date can't be added.

## Calculations (never stored)

- Repair cost = device cost + costs of its parts
- Repair profit = its sale line price − its share of fees and shipping − repair cost
	- A listed repair shows its expected profit at the listed price. It counts in totals only once sold.
- Scrap device net = sum of its scrap lines, plus its whole-device sale if any − those lines' share of fees and shipping − device cost
- Overhead = tools + consumable purchases
- Inventory value on a given date = cost of all devices and parts purchased by that date and, as of that date, not yet sold (by saleDate) or disposed of (by disposeDate). It uses dates, never isAvailable.
	- Listed items, devices under repair and parts in unsold repairs still count. A repair's device and parts leave inventory on the repair's saleDate.
	- A scrap device counts at full cost until it's sold whole or gets a disposeDate.
	- Tools are excluded, since they're overhead.
- Cash position = sold line prices − fees − shipping − all purchases
- Profit = cash position + inventory value
- Sales and profit figures count only completed sales (those with a saleDate).
- The dashboard shows figures as of today: purchases, sales and disposals dated later aren't counted yet.
- Scrap device results list every scrap device: what its scrap lines (and its whole-device sale, if any) brought in, less their share of fees and shipping and the device's cost. A device is finished once sold whole or disposed of.

## Key views

- **Purchases:** list with derived item summaries, plus the entry form with item groups
- **Inventory:** available devices, parts and tools, filterable, with views for items in a repair, listed for sale, or disposed of
- **Repairs:** list filterable by derived status; detail page with device, parts used, images, cost and profit
- **Sales:** list with line items, listed vs. sold
- **Dashboard:** total invested, total sales, cash position, profit, profit per repair, scrap device results, inventory value, overhead, and revenue broken down by line type (repairs, devices, parts, tools, scrap parts)
- **Yearly export:** CSV of purchases, sales and year-end inventory value for my tax accountant
	- For a chosen calendar year: purchases dated in the year; one row per line of sales completed in the year, with its share of fees and shipping; and the devices and parts in stock on Dec 31. Each file ends with a Total row. The page also shows inventory value on Jan 1 and Dec 31.

## How to work

This file is SPEC.md, the source of truth for what to build. Work with it like this:

1. Review this spec and flag anything in the schema or rules that looks inconsistent. Don't write code yet.
2. Propose a step-by-step build plan and save it to PLAN.md as a checklist. Wait for my approval.
3. Create a short CLAUDE.md with the standing rules for this project: the stack, the money rules, the naming conventions, my formatting preferences, and instructions to read SPEC.md for requirements and PLAN.md for progress.
4. Build one PLAN.md step at a time, in small pieces I can test. After each step, tick it off in PLAN.md, note anything a future session needs to know, and commit.
5. If a design decision changes, update SPEC.md so it stays accurate.
