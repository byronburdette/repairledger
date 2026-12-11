import type { FunctionReturnType } from "convex/server";
import type { api } from "@convex/_generated/api";
import type { DeviceType, ItemType } from "@/lib/options";

export type InventoryItem = FunctionReturnType<
	typeof api.inventory.listAvailable
>[number];

export type Filters = {
	search: string;
	itemType: ItemType | "all";
	// These two only apply while itemType is "device".
	deviceType: DeviceType | "all";
	condition: "all" | "scrap" | "notScrap";
};

export const noFilters: Filters = {
	search: "",
	itemType: "all",
	deviceType: "all",
	condition: "all",
};

/** The items that match every filter. */
export function filterItems<Item extends InventoryItem>(
	items: Item[],
	{ search, itemType, deviceType, condition }: Filters,
): Item[] {
	// Every word must appear, in any order, so "pixel screen" finds
	// "Screen for Pixel 8".
	const words = search.toLowerCase().split(/\s+/).filter(Boolean);

	return items.filter((item) => {
		if (itemType !== "all" && item.itemType !== itemType) return false;
		if (itemType === "device" && item.itemType === "device") {
			if (deviceType !== "all" && item.deviceType !== deviceType) {
				return false;
			}
			if (condition !== "all" && item.isScrap !== (condition === "scrap"))
				return false;
		}
		const note = item.itemType === "part" ? undefined : item.note;
		const text = [item.title, note, item.purchase.title]
			.join(" ")
			.toLowerCase();
		return words.every((word) => text.includes(word));
	});
}
