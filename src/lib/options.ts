import type { Infer } from "convex/values";
import type { ItemRef } from "@convex/lib/item";
import type { deviceType, market } from "@convex/schema";

// Infer turns a Convex validator into a TypeScript type, so the schema stays
// the only place these values are listed. Record makes TypeScript report an
// error here if one is added to the schema without a label.
export type DeviceType = Infer<typeof deviceType>;
export type Market = Infer<typeof market>;

export const deviceTypeLabels: Record<DeviceType, string> = {
	phone: "Phone",
	laptop: "Laptop",
	console: "Console",
	controller: "Controller",
	cpu: "CPU",
	motherboard: "Motherboard",
	gpu: "GPU",
	other: "Other",
};

export const marketLabels: Record<Market, string> = {
	ebay: "eBay",
	facebook: "Facebook",
	amazon: "Amazon",
	local: "Local",
	other: "Other",
};

export type ItemType = ItemRef["itemType"];

export const itemTypeLabels: Record<ItemType, string> = {
	device: "Device",
	part: "Part",
	tool: "Tool",
};

export type LineType = "repair" | "device" | "part" | "tool" | "scrap";

export const lineTypeLabels: Record<LineType, string> = {
	repair: "Repair",
	device: "Device",
	part: "Part",
	tool: "Tool",
	scrap: "Scrap part",
};

export const repairStatusLabels = {
	pending: "Pending",
	listed: "Listed",
	sold: "Sold",
} as const;
