import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { repairCost, repairProfit } from "./repair";
import { lineLink, lineShares } from "./sale";

// The dashboard's figures (SPEC "Calculations"). They're worked out from
// whole tables each time and never stored. computeFigures is a plain function
// of the rows, so it can be tested with hand-made data and reused for the
// yearly export.

export type Tables = {
	purchases: Doc<"purchase">[];
	devices: Doc<"device">[];
	parts: Doc<"part">[];
	tools: Doc<"tool">[];
	repairs: Doc<"repair">[];
	repairParts: Doc<"repairPart">[];
	sales: Doc<"sale">[];
	saleItems: Doc<"saleItem">[]; // in the order they were added
};

/** Reads every table the figures need. Each is one read, not one per row. */
export async function loadTables(ctx: QueryCtx): Promise<Tables> {
	return {
		purchases: await ctx.db.query("purchase").collect(),
		devices: await ctx.db.query("device").collect(),
		parts: await ctx.db.query("part").collect(),
		tools: await ctx.db.query("tool").collect(),
		repairs: await ctx.db.query("repair").collect(),
		repairParts: await ctx.db.query("repairPart").collect(),
		sales: await ctx.db.query("sale").collect(),
		// With no index, rows come in the order they were added.
		saleItems: await ctx.db.query("saleItem").collect(),
	};
}

export type LineType = "repair" | "device" | "part" | "tool" | "scrap";

/**
 * Every figure as of the end of `asOf` (YYYY-MM-DD). Purchases and sales
 * dated later are left out, so the result is what the books said that day.
 */
export function computeFigures(tables: Tables, asOf: string) {
	// The details are for the export; the dashboard only needs the figures.
	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	const { stock, soldLines, shares, ...figures } = analyze(tables, asOf);
	return figures;
}

/** computeFigures, plus the rows behind it: what's in stock, and the sold
 * lines with their shares of fees and shipping. */
export function analyze(tables: Tables, asOf: string) {
	const purchaseById = new Map(tables.purchases.map((row) => [row._id, row]));
	const bought = (item: { purchaseId: Id<"purchase"> }) =>
		purchaseById.get(item.purchaseId)!.purchaseDate <= asOf;

	// Completed sales only: they need a sale date, on or before asOf.
	const soldSales = new Map(
		tables.sales
			.filter((sale) => sale.saleDate && sale.saleDate <= asOf)
			.map((sale) => [sale._id, sale]),
	);

	// Each line's share of its sale's fees and shipping.
	const linesBySale = new Map<Id<"sale">, Doc<"saleItem">[]>();
	for (const line of tables.saleItems) {
		const lines = linesBySale.get(line.saleId) ?? [];
		lines.push(line);
		linesBySale.set(line.saleId, lines);
	}
	const shares = new Map<Id<"saleItem">, number>();
	for (const sale of soldSales.values()) {
		const lines = linesBySale.get(sale._id) ?? [];
		for (const [id, share] of lineShares(sale, lines))
			shares.set(id, share);
	}
	const soldLines = tables.saleItems.filter((line) =>
		soldSales.has(line.saleId),
	);
	const saleDateOf = (line: Doc<"saleItem">) =>
		soldSales.get(line.saleId)!.saleDate!;

	// Money in and out.
	let totalSales = 0;
	const revenueByType: Record<LineType, number> = {
		repair: 0,
		device: 0,
		part: 0,
		tool: 0,
		scrap: 0,
	};
	for (const line of soldLines) {
		totalSales += line.price;
		revenueByType[lineLink(line).lineType] += line.price;
	}
	let fees = 0;
	let shippingCost = 0;
	for (const sale of soldSales.values()) {
		fees += sale.fees;
		shippingCost += sale.shippingCost;
	}
	const purchases = tables.purchases.filter(
		(row) => row.purchaseDate <= asOf,
	);
	const totalInvested = sum(purchases.map((row) => row.cost));
	const cashPosition = totalSales - fees - shippingCost - totalInvested;

	// Items that have left inventory by being sold, directly or in a repair.
	// Scrap lines don't count: a scrap device stays until it's sold whole.
	const partsByRepair = new Map<Id<"repair">, Id<"part">[]>();
	for (const { repairId, partId } of tables.repairParts) {
		partsByRepair.set(repairId, [
			...(partsByRepair.get(repairId) ?? []),
			partId,
		]);
	}
	const repairById = new Map(tables.repairs.map((row) => [row._id, row]));
	const soldItemIds = new Set<string>();
	for (const line of soldLines) {
		if ("deviceId" in line) soldItemIds.add(line.deviceId);
		if ("partId" in line) soldItemIds.add(line.partId);
		if ("repairId" in line) {
			soldItemIds.add(repairById.get(line.repairId)!.deviceId);
			for (const partId of partsByRepair.get(line.repairId) ?? []) {
				soldItemIds.add(partId);
			}
		}
	}

	// Inventory value: devices and parts bought, not yet sold or disposed of.
	// It goes by dates, never isAvailable. Tools are overhead, so they're out.
	const inStock = (item: Doc<"device"> | Doc<"part">) =>
		bought(item) &&
		!soldItemIds.has(item._id) &&
		!(item.disposeDate && item.disposeDate <= asOf);
	const stock = {
		devices: tables.devices.filter(inStock),
		parts: tables.parts.filter(inStock),
	};
	const inventoryValue =
		sum(stock.devices.map((row) => row.cost)) +
		sum(stock.parts.map((row) => row.cost));

	const overhead =
		sum(tables.tools.filter(bought).map((row) => row.cost)) +
		sum(purchases.filter((row) => row.isConsumable).map((row) => row.cost));

	// Profit per sold repair, newest sale first.
	const deviceById = new Map(tables.devices.map((row) => [row._id, row]));
	const partById = new Map(tables.parts.map((row) => [row._id, row]));
	const repairs = soldLines
		.flatMap((line) => ("repairId" in line ? [{ line }] : []))
		.map(({ line }) => {
			const repair = repairById.get(line.repairId)!;
			const device = deviceById.get(repair.deviceId)!;
			const parts = (partsByRepair.get(repair._id) ?? []).map((id) =>
				partById.get(id)!,
			);
			const cost = repairCost(device, parts);
			const share = shares.get(line._id)!;
			return {
				repairId: repair._id,
				title: device.title,
				saleId: line.saleId,
				saleDate: saleDateOf(line),
				price: line.price,
				share,
				cost,
				profit: repairProfit(line.price, share, cost),
			};
		})
		.sort((a, b) => b.saleDate.localeCompare(a.saleDate));

	// Scrap devices: what their parts (and the rest of the device, if sold
	// whole) brought in, less their share of fees and shipping and their cost.
	const scrapDevices = tables.devices
		.filter((device) => device.isScrap && bought(device))
		.map((device) => {
			const lines = soldLines.filter(
				(line) =>
					("scrapDeviceId" in line &&
						line.scrapDeviceId === device._id) ||
					("deviceId" in line && line.deviceId === device._id),
			);
			const income = sum(lines.map((line) => line.price));
			const share = sum(lines.map((line) => shares.get(line._id)!));
			const isDone =
				soldItemIds.has(device._id) ||
				Boolean(device.disposeDate && device.disposeDate <= asOf);
			return {
				deviceId: device._id,
				title: device.title,
				partsSold: lines.filter((line) => "scrapDeviceId" in line)
					.length,
				isSoldWhole: soldItemIds.has(device._id),
				isDone,
				income,
				share,
				cost: device.cost,
				net: income - share - device.cost,
			};
		});

	return {
		asOf,
		totalInvested,
		totalSales,
		fees,
		shippingCost,
		cashPosition,
		inventoryValue,
		profit: cashPosition + inventoryValue,
		overhead,
		revenueByType,
		repairs,
		scrapDevices,
		stock,
		soldLines,
		shares,
	};
}

export type Figures = ReturnType<typeof computeFigures>;

/**
 * Profit at the end of each month, from the month of the first purchase up
 * to `asOf`. The last point is `asOf` itself, so it matches the dashboard.
 */
export function profitHistory(tables: Tables, asOf: string) {
	const dates = tables.purchases
		.map((row) => row.purchaseDate)
		.filter((date) => date <= asOf)
		.sort();
	if (dates.length === 0) return [];
	return monthEnds(dates[0], asOf).map((date) => {
		const figures = computeFigures(tables, date);
		return {
			month: date.slice(0, 7), // YYYY-MM
			asOf: date,
			profit: figures.profit,
			cashPosition: figures.cashPosition,
			inventoryValue: figures.inventoryValue,
		};
	});
}

/** The last day of each month from `start`'s month to `end`, ending on `end`. */
export function monthEnds(start: string, end: string): string[] {
	const dates: string[] = [];
	let year = Number(start.slice(0, 4));
	let month = Number(start.slice(5, 7)); // 1 to 12
	for (;;) {
		// Day 0 of the next month is the last day of this one.
		const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
		const date = `${year}-${String(month).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
		if (date >= end) {
			dates.push(end);
			return dates;
		}
		dates.push(date);
		month += 1;
		if (month > 12) {
			month = 1;
			year += 1;
		}
	}
}

function sum(values: number[]) {
	return values.reduce((total, value) => total + value, 0);
}
