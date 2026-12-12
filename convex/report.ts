import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { analyze, loadTables } from "./lib/figures";
import { lineLink } from "./lib/sale";

// The yearly export for the accountant. The browser turns these rows into
// CSV files; the server only gathers them.

/** Years that have a purchase or a completed sale, newest first. */
export const years = query({
	args: {},
	handler: async (ctx) => {
		const years = new Set<number>();
		for (const row of await ctx.db.query("purchase").collect()) {
			years.add(Number(row.purchaseDate.slice(0, 4)));
		}
		for (const row of await ctx.db.query("sale").collect()) {
			if (row.saleDate) years.add(Number(row.saleDate.slice(0, 4)));
		}
		return [...years].sort((a, b) => b - a);
	},
});

/** Everything the accountant needs for one calendar year. */
export const year = query({
	args: { year: v.number() },
	handler: async (ctx, { year }) => {
		if (!Number.isInteger(year) || year < 2000 || year > 2999) {
			throw new ConvexError("That isn't a valid year.");
		}
		const tables = await loadTables(ctx);
		const start = `${year}-01-01`;
		const end = `${year}-12-31`;
		const inYear = (date: string) => date >= start && date <= end;
		const atEnd = analyze(tables, end);
		const atStart = analyze(tables, `${year - 1}-12-31`);

		const purchaseById = new Map(
			tables.purchases.map((row) => [row._id, row]),
		);
		const titles = new Map<string, string>();
		for (const row of [
			...tables.devices,
			...tables.parts,
			...tables.tools,
		]) {
			titles.set(row._id, row.title);
		}
		for (const repair of tables.repairs) {
			titles.set(repair._id, titles.get(repair.deviceId)!);
		}

		// Purchases made in the year, oldest first, with what they held.
		const counts = new Map<Id<"purchase">, Record<string, number>>();
		const count = (purchaseId: Id<"purchase">, kind: string) => {
			const row = counts.get(purchaseId) ?? {};
			row[kind] = (row[kind] ?? 0) + 1;
			counts.set(purchaseId, row);
		};
		for (const row of tables.devices) count(row.purchaseId, "device");
		for (const row of tables.parts) count(row.purchaseId, "part");
		for (const row of tables.tools) count(row.purchaseId, "tool");
		const purchases = tables.purchases
			.filter((row) => inYear(row.purchaseDate))
			.sort((a, b) => a.purchaseDate.localeCompare(b.purchaseDate))
			.map((row) => ({
				purchaseDate: row.purchaseDate,
				title: row.title,
				market: row.market,
				seller: row.seller,
				isConsumable: row.isConsumable,
				items: describeCounts(counts.get(row._id) ?? {}),
				cost: row.cost,
				listingUrl: row.listingUrl,
			}));

		// Sold lines from sales completed in the year, in date order, each
		// with its share of the sale's fees and shipping.
		const saleById = new Map(tables.sales.map((row) => [row._id, row]));
		const sales = atEnd.soldLines
			.map((line) => ({ line, sale: saleById.get(line.saleId)! }))
			.filter(({ sale }) => inYear(sale.saleDate!))
			// sort keeps the line order within a sale, because it's stable.
			.sort((a, b) => a.sale.saleDate!.localeCompare(b.sale.saleDate!))
			.map(({ line, sale }) => {
				const { lineType, itemId } = lineLink(line);
				const title = titles.get(itemId)!;
				const share = atEnd.shares.get(line._id)!;
				return {
					saleDate: sale.saleDate!,
					saleId: sale._id,
					market: sale.market,
					customer: sale.customer,
					lineType,
					item:
						lineType === "scrap"
							? `${line.note} from ${title}`
							: title,
					note: lineType === "scrap" ? undefined : line.note,
					price: line.price,
					share,
					net: line.price - share,
				};
			});

		// Devices and parts in stock at the end of the year.
		const inventory = [
			...atEnd.stock.devices.map((row) => ({
				itemType: "device" as const,
				deviceType: row.type,
				isScrap: row.isScrap,
				...stockRow(row),
			})),
			...atEnd.stock.parts.map((row) => ({
				itemType: "part" as const,
				deviceType: undefined,
				isScrap: false,
				...stockRow(row),
			})),
		].sort((a, b) => a.purchaseDate.localeCompare(b.purchaseDate));
		function stockRow(row: {
			title: string;
			cost: number;
			purchaseId: Id<"purchase">;
		}) {
			const purchase = purchaseById.get(row.purchaseId)!;
			return {
				title: row.title,
				purchaseTitle: purchase.title,
				purchaseDate: purchase.purchaseDate,
				cost: row.cost,
			};
		}

		const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
		return {
			year,
			summary: {
				purchases: sum(purchases.map((row) => row.cost)),
				sales: sum(sales.map((row) => row.price)),
				feesAndShipping: sum(sales.map((row) => row.share)),
				openingInventory: atStart.inventoryValue,
				closingInventory: atEnd.inventoryValue,
			},
			purchases,
			sales,
			inventory,
		};
	},
});

function describeCounts(counts: Record<string, number>) {
	return Object.entries(counts)
		.map(([kind, n]) => `${n} ${kind}${n === 1 ? "" : "s"}`)
		.join(", ");
}
