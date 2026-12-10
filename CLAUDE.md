# Repair Ledger

Single-user web app that tracks the expenses, inventory and profit of a tech repair business. It runs locally for now; don't build hosting features.

- Read [SPEC.md](SPEC.md) for requirements. It is the source of truth: if a design decision changes, update it.
- Read [PLAN.md](PLAN.md) for progress and session notes before starting work.

## Workflow

- Build one PLAN.md step at a time, in small pieces the user can test, then stop.
- After each step, tick it off in PLAN.md, note anything a future session needs, and commit.

## Stack

- Next.js, TypeScript, Tailwind CSS and shadcn/ui
- Convex (local deployment) for the database and image storage
- React Hook Form + Zod, Recharts and Sonner (both through shadcn/ui), Vitest + convex-test
- npm. Ask before adding other libraries.

## Money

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
