# Repair Ledger

Single-user web app that tracks the expenses, inventory and profit of a tech repair business. It runs locally for now; don't build hosting features.

- Read [SPEC.md](SPEC.md) for requirements. It is the source of truth: if a design decision changes, update it.
- Read [PLAN.md](PLAN.md) for progress and session notes before starting work.

## Workflow

- All 18 PLAN.md steps are done. New work comes as requests from the user. Keep the same rhythm: small pieces the user can test, then stop and say how to try it.
- After each change, add a session note to PLAN.md if a future session needs to know something, update SPEC.md if a decision changed, and commit.
- Push to GitHub (`origin`) only when the user asks.

## Commands

- `npm run dev`: run the app (http://localhost:3000) and the local database together
- `npm test`: run the automated tests (`npm run test:watch` reruns them on save)
- `npm run backup` / `npm run restore -- <zip>`: save or restore the whole database (see README.md)
- Before each commit, run `npm test`, `npm run lint`, `npm run typecheck` and `npm run format`

## Working safely

- The local database (`.convex/`) holds the user's real business data. Never delete it, never run `git clean -x`, and never add test data to it.
- To try changes in a browser, use a scratch copy of the project with its own Convex deployment and ports. PLAN.md's session notes say how.
- Don't stop the user's servers (ports 3000, 3210, 3211). Stop only processes you started.
- The Start-menu app serves the production build from `.next`. Don't run `npm run build` while it's running (port 3000 in use).

## Stack

- Next.js, TypeScript, Tailwind CSS and shadcn/ui
- Convex (local deployment) for the database and image storage
- React Hook Form + Zod, Recharts and Sonner (both through shadcn/ui), next-themes, Vitest + convex-test
- npm. Ask before adding other libraries.

- Import Convex's generated API from `@convex/_generated/api`, and app code from `@/`.
- Read [AGENTS.md](AGENTS.md): the Next.js and Convex docs for the installed versions are in `node_modules`.

## Money

- Use the functions in `convex/lib/money.ts` for all conversions and splits.
- Store integer cents. Enter and display dollars with 2 decimal places.
- Convert with `Math.round(dollars * 100)`, never truncation. Limit inputs to 2 decimal places.
- Splits must add up exactly, with leftover cents going to the first rows.
- Item costs must always add up exactly to their purchase's cost. Never rebalance silently.
- Calculated figures (profit, fee shares, repair status, inventory value) are never stored.
- Inventory value comes from dates (purchase, sale, dispose), never from `isAvailable`.

## Naming

- Tables and fields are camelCase, and table names are singular.
- `cost` = money spent, `price` = money received.
- Dates are `YYYY-MM-DD` strings named `...Date`. Set `updatedTime` on every edit to tables that have it.

## Formatting

- Prettier, with tabs instead of spaces and `tabWidth: 4`.

## Explaining

- The user knows JS/TS and SQL well and is learning React. Briefly explain React patterns as they're used, and point out where Convex differs from SQL.

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

`node_modules/convex/docs/index.md` lists every page.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->
