import type { UseFormReturn } from "react-hook-form";
import { z } from "zod";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { centsToInput, formatCents, parseDollars } from "@convex/lib/money";
import { isDate } from "@convex/lib/validate";
import {
	deviceTypeLabels,
	marketLabels,
	type LineType,
	type Market,
} from "@/lib/options";

// Like purchase-schema.ts: inputs hold text, and the schema turns it into
// what the database wants.

const dollars = z.string().transform((text, ctx) => {
	const cents = parseDollars(text);
	if (cents === null) {
		ctx.addIssue(text.trim() ? "Enter an amount like 12.50" : "Required");
		return z.NEVER;
	}
	return cents;
});

// Blank means $0, for fees and shipping that weren't charged.
const optionalDollars = z
	.string()
	.transform((text) => (text.trim() ? text : "0"))
	.pipe(dollars);

const optionalText = z.string().transform((text) => text.trim() || undefined);

// One line, as the form holds it. The item was chosen from a list, so its
// title and details are kept here only to show them.
const lineInput = z.object({
	// Set for lines that are already saved, when editing a sale.
	saleItemId: z.string().optional(),
	lineType: z.enum(["repair", "device", "part", "tool", "scrap"]),
	itemId: z.string(),
	title: z.string(),
	detail: z.string(),
	// The sale date can't be before this.
	latestPurchaseDate: z.string().optional(),
	price: z.string(),
	note: z.string(),
});

const line = lineInput
	.extend({ price: dollars, note: optionalText })
	.superRefine((line, ctx) => {
		if (line.lineType === "scrap" && !line.note) {
			ctx.addIssue({
				code: "custom",
				path: ["note"],
				message: "Required",
			});
		}
	})
	// Each kind of line links to its own table. The casts are safe because
	// the IDs came from lists of those tables.
	.transform(({ saleItemId, title, latestPurchaseDate, ...rest }) => ({
		// Kept for the sale date check below, then dropped.
		dateCheck: { title, latestPurchaseDate },
		saleItemId: saleItemId as Id<"saleItem"> | undefined,
		line: toSaleLine(rest),
	}));

function toSaleLine({
	lineType,
	itemId,
	price,
	note,
}: {
	lineType: LineType;
	itemId: string;
	price: number;
	note: string | undefined;
}) {
	switch (lineType) {
		case "repair":
			return {
				lineType,
				repairId: itemId as Id<"repair">,
				price,
				note,
			};
		case "device":
			return {
				lineType,
				deviceId: itemId as Id<"device">,
				price,
				note,
			};
		case "part":
			return { lineType, partId: itemId as Id<"part">, price, note };
		case "tool":
			return { lineType, toolId: itemId as Id<"tool">, price, note };
		case "scrap":
			return {
				lineType,
				scrapDeviceId: itemId as Id<"device">,
				price,
				note: note ?? "",
			};
	}
}

export const saleSchema = z
	.object({
		market: z.enum(Object.keys(marketLabels) as Market[]),
		customer: optionalText,
		fees: optionalDollars,
		shippingCost: optionalDollars,
		saleDate: z
			.string()
			.refine((date) => !date || isDate(date), "Enter a date")
			.transform((date) => date || undefined),
		lines: z.array(line).min(1, "Add at least one item"),
	})
	.superRefine((sale, ctx) => {
		if (!sale.saleDate) return;
		for (const { dateCheck } of sale.lines) {
			const { title, latestPurchaseDate } = dateCheck;
			if (latestPurchaseDate && sale.saleDate < latestPurchaseDate) {
				ctx.addIssue({
					code: "custom",
					path: ["saleDate"],
					message: `"${title}" was bought later than this`,
				});
				return;
			}
		}
	})
	.transform(({ lines, ...sale }) => ({
		...sale,
		lines: lines.map(({ saleItemId, line }) => ({ saleItemId, line })),
	}));

export type LineValues = z.input<typeof lineInput>;

export type SaleValues = {
	market: Market;
	customer: string;
	fees: string;
	shippingCost: string;
	saleDate: string;
	lines: LineValues[];
};

export type SaleOutput = z.output<typeof saleSchema>;
export type SaleFormReturn = UseFormReturn<SaleValues, unknown, SaleOutput>;

export const emptySale: SaleValues = {
	market: "ebay",
	customer: "",
	fees: "",
	shippingCost: "",
	saleDate: "",
	lines: [],
};

export type LoadedSale = NonNullable<FunctionReturnType<typeof api.sale.get>>;
export type LoadedLine = LoadedSale["lines"][number];

/** A saved sale as form values, for editing it. */
export function saleValues({ sale, lines }: LoadedSale): SaleValues {
	return {
		market: sale.market,
		customer: sale.customer ?? "",
		fees: centsToInput(sale.fees),
		shippingCost: centsToInput(sale.shippingCost),
		saleDate: sale.saleDate ?? "",
		lines: lines.map((line) => ({
			saleItemId: line.saleItemId,
			lineType: line.lineType,
			itemId: line.itemId,
			title: line.title,
			detail: lineDetail(line),
			latestPurchaseDate: line.latestPurchaseDate,
			price: centsToInput(line.price),
			note: line.note ?? "",
		})),
	};
}

/** What a saved line sells, in a few words. */
export function lineDetail(line: LoadedLine) {
	const type = line.deviceType
		? `${deviceTypeLabels[line.deviceType]} · `
		: "";
	if (line.lineType === "repair") {
		return `${type}${line.partCount} ${line.partCount === 1 ? "part" : "parts"} · cost ${formatCents(line.cost)}`;
	}
	return `${type}cost ${formatCents(line.cost)} · ${line.purchase?.title}`;
}

export type { LineType };
