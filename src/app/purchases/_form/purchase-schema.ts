import type { FunctionReturnType } from "convex/server";
import type { UseFormReturn } from "react-hook-form";
import { z } from "zod";
import type { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { centsToInput, parseDollars } from "@convex/lib/money";
import { isDate, isWebLink, maxUnits } from "@convex/lib/validate";
import {
	deviceTypeLabels,
	marketLabels,
	type DeviceType,
	type Market,
} from "@/lib/options";

// A Zod schema checks the form and converts it at the same time. Inputs hold
// text, so each field starts as a string and comes out as what the database
// wants: "$12.50" becomes 1250 cents, and blank optional text is left out.

const requiredText = z.string().trim().min(1, "Required");
const optionalText = z.string().transform((text) => text.trim() || undefined);

const dollars = z.string().transform((text, ctx) => {
	const cents = parseDollars(text);
	if (cents === null) {
		ctx.addIssue(text.trim() ? "Enter an amount like 12.50" : "Required");
		return z.NEVER;
	}
	return cents;
});

const quantity = z
	.string()
	.trim()
	.regex(/^\d+$/, "Enter a whole number")
	.transform(Number)
	.refine((n) => n >= 1 && n <= maxUnits, `Enter 1 to ${maxUnits}`);

const purchaseFields = {
	title: requiredText,
	market: z.enum(Object.keys(marketLabels) as Market[]),
	seller: optionalText,
	listingUrl: optionalText.refine(
		(url) => !url || isWebLink(url),
		"Enter a full link, starting with https://",
	),
	cost: dollars,
	purchaseDate: z.string().refine(isDate, "Enter a date"),
};

// What the inputs of one item group hold, before any checks.
const groupInput = z.object({
	itemType: z.enum(["device", "part", "tool"]),
	deviceType: z.enum(Object.keys(deviceTypeLabels) as DeviceType[]),
	isScrap: z.boolean(),
	title: z.string(),
	quantity: z.string(),
	cost: z.string(),
	note: z.string(),
});

const group = groupInput
	.extend({
		title: requiredText,
		quantity,
		cost: dollars,
		note: optionalText,
	})
	// Keeps only the fields that apply to the group's type.
	.transform(({ itemType, deviceType, isScrap, note, ...shared }) => {
		switch (itemType) {
			case "device":
				return { ...shared, itemType, deviceType, isScrap, note };
			case "tool":
				return { ...shared, itemType, note };
			case "part":
				return { ...shared, itemType };
		}
	});

// What the inputs of one already saved item hold. Its type can't change.
const itemInput = z.object({
	itemType: z.enum(["device", "part", "tool"]),
	itemId: z.string(),
	deviceType: z.enum(Object.keys(deviceTypeLabels) as DeviceType[]),
	isScrap: z.boolean(),
	title: z.string(),
	cost: z.string(),
	note: z.string(),
});

const item = itemInput
	.extend({ title: requiredText, cost: dollars, note: optionalText })
	.transform(({ itemType, itemId, deviceType, isScrap, note, ...shared }) => {
		// The casts are safe because itemValues() below takes each ID from
		// a row of the matching table.
		switch (itemType) {
			case "device":
				return {
					...shared,
					itemType,
					itemId: itemId as Id<"device">,
					deviceType,
					isScrap,
					note,
				};
			case "tool":
				return {
					...shared,
					itemType,
					itemId: itemId as Id<"tool">,
					note,
				};
			case "part":
				return {
					...shared,
					itemType,
					itemId: itemId as Id<"part">,
				};
		}
	});

export const purchaseSchema = z.discriminatedUnion("isConsumable", [
	z.object({
		...purchaseFields,
		isConsumable: z.literal(true),
		// Items are hidden for consumables, so ignore what's in them.
		items: z.array(itemInput).transform(() => []),
		groups: z.array(groupInput).transform(() => []),
	}),
	z.object({
		...purchaseFields,
		isConsumable: z.literal(false),
		items: z.array(item), // already saved ones, when editing
		groups: z.array(group), // new ones to add
	}),
]);

export type GroupValues = z.input<typeof groupInput>;
export type ItemValues = z.input<typeof itemInput>;

// What the form's inputs hold while it's being filled in.
export type PurchaseValues = {
	[key in keyof typeof purchaseFields]: z.input<(typeof purchaseFields)[key]>;
} & { isConsumable: boolean; items: ItemValues[]; groups: GroupValues[] };

// What comes out when every check passes, ready to save.
export type PurchaseOutput = z.output<typeof purchaseSchema>;

export type PurchaseFormReturn = UseFormReturn<
	PurchaseValues,
	unknown,
	PurchaseOutput
>;

export const emptyGroup: GroupValues = {
	itemType: "device",
	deviceType: "phone",
	isScrap: false,
	title: "",
	quantity: "1",
	cost: "",
	note: "",
};

export const emptyPurchase: PurchaseValues = {
	title: "",
	market: "ebay",
	seller: "",
	listingUrl: "",
	cost: "",
	purchaseDate: "",
	isConsumable: false,
	items: [],
	groups: [emptyGroup],
};

export type LoadedPurchase = NonNullable<
	FunctionReturnType<typeof api.purchase.get>
>;

/** Turns a saved purchase into text for the form's inputs. */
export function purchaseValues(loaded: LoadedPurchase): PurchaseValues {
	const { purchase, devices, parts, tools } = loaded;
	return {
		title: purchase.title,
		market: purchase.market,
		seller: purchase.seller ?? "",
		listingUrl: purchase.listingUrl ?? "",
		cost: centsToInput(purchase.cost),
		purchaseDate: purchase.purchaseDate,
		isConsumable: purchase.isConsumable,
		items: [
			...devices.map((row) => ({
				...itemValues(row),
				itemType: "device" as const,
				deviceType: row.type,
				isScrap: row.isScrap,
			})),
			...parts.map((row) => ({
				...itemValues(row),
				itemType: "part" as const,
			})),
			...tools.map((row) => ({
				...itemValues(row),
				itemType: "tool" as const,
			})),
		],
		// Ready in case a consumable is switched to having items.
		groups: purchase.isConsumable
			? [{ ...emptyGroup, cost: centsToInput(purchase.cost) }]
			: [],
	};
}

function itemValues(row: {
	_id: string;
	title: string;
	cost: number;
	note?: string;
}) {
	return {
		itemId: row._id,
		title: row.title,
		cost: centsToInput(row.cost),
		note: row.note ?? "",
		// Only used for devices, which replace them.
		deviceType: "other" as const,
		isScrap: false,
	};
}
