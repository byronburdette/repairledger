import { expect, test } from "vitest";
import {
	filterItems,
	noFilters,
	type Filters,
	type InventoryItem,
} from "./filter-items";

function item(title: string, fields: object) {
	const purchase = { title: "Big lot", purchaseDate: "2026-12-01" };
	return { title, cost: 100, purchase, ...fields } as InventoryItem;
}

const items = [
	item("Pixel 8", {
		itemType: "device",
		deviceType: "phone",
		isScrap: false,
		note: "Cracked",
	}),
	item("iPhone 12", {
		itemType: "device",
		deviceType: "phone",
		isScrap: true,
	}),
	item("ThinkPad", {
		itemType: "device",
		deviceType: "laptop",
		isScrap: true,
	}),
	item("Screen for Pixel 8", { itemType: "part" }),
	item("Heat gun", { itemType: "tool", note: "Loud" }),
];

test.each<[Partial<Filters>, string[]]>([
	[{}, items.map((row) => row.title)],
	[{ itemType: "part" }, ["Screen for Pixel 8"]],
	[{ itemType: "tool" }, ["Heat gun"]],
	[{ itemType: "device" }, ["Pixel 8", "iPhone 12", "ThinkPad"]],
	[{ itemType: "device", deviceType: "phone" }, ["Pixel 8", "iPhone 12"]],
	[{ itemType: "device", condition: "scrap" }, ["iPhone 12", "ThinkPad"]],
	[{ itemType: "device", condition: "notScrap" }, ["Pixel 8"]],
	[
		{ itemType: "device", deviceType: "phone", condition: "scrap" },
		["iPhone 12"],
	],
	// Device filters are hidden for other types, so they're ignored.
	[{ itemType: "part", deviceType: "laptop" }, ["Screen for Pixel 8"]],
	[{ search: " PIXEL  screen" }, ["Screen for Pixel 8"]],
	[{ search: "cracked" }, ["Pixel 8"]],
	[{ search: "big lot loud" }, ["Heat gun"]],
	[{ search: "pixel", itemType: "device" }, ["Pixel 8"]],
	[{ search: "undefined" }, []],
])("filters by %o", (filters, titles) => {
	const shown = filterItems(items, { ...noFilters, ...filters });
	expect(shown.map((row) => row.title)).toEqual(titles);
});
