import type { UseFormReturn } from "react-hook-form";
import { z } from "zod";
import { parseDollars } from "@convex/lib/money";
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

export const purchaseSchema = z.discriminatedUnion("isConsumable", [
	z.object({
		...purchaseFields,
		isConsumable: z.literal(true),
		// Item groups are hidden for consumables, so ignore what's in them.
		groups: z.array(groupInput).transform(() => []),
	}),
	z.object({
		...purchaseFields,
		isConsumable: z.literal(false),
		groups: z.array(group).min(1),
	}),
]);

export type GroupValues = z.input<typeof groupInput>;

// What the form's inputs hold while it's being filled in.
export type PurchaseValues = {
	[key in keyof typeof purchaseFields]: z.input<(typeof purchaseFields)[key]>;
} & { isConsumable: boolean; groups: GroupValues[] };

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
	groups: [emptyGroup],
};
