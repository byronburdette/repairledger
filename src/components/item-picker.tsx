import { useState } from "react";
import { formatCents } from "@convex/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/dates";
import type { InventoryItem } from "@/lib/filter-items";
import { deviceTypeLabels } from "@/lib/options";

/** What the picker shows for one item. */
export type PickerRow = {
	key: string;
	title: string;
	detail: string;
	// Searched as well as the title and detail, such as a note.
	extraText?: string;
};

// React pattern: <Item> makes this component generic, like a generic
// function. If it's given parts, `onPick` receives a part.
type ItemPickerProps<Item> = {
	items: Item[] | undefined; // undefined while loading
	describe: (item: Item) => PickerRow;
	pickLabel: string; // the button on each row, such as "Add"
	emptyText: string;
	isBusy: boolean;
	onPick: (item: Item) => void;
};

// A searchable list of items, each with a button to choose it.
export function ItemPicker<Item>({
	items,
	describe,
	pickLabel,
	emptyText,
	isBusy,
	onPick,
}: ItemPickerProps<Item>) {
	const [search, setSearch] = useState("");
	if (items === undefined) {
		return <p className="text-sm text-muted-foreground">Loading…</p>;
	}
	if (items.length === 0) {
		return <p className="text-sm text-muted-foreground">{emptyText}</p>;
	}

	// Every word must appear, in any order.
	const words = search.toLowerCase().split(/\s+/).filter(Boolean);
	const shown = items
		.map((item) => ({ item, row: describe(item) }))
		.filter(({ row }) => {
			const text = [row.title, row.detail, row.extraText]
				.join(" ")
				.toLowerCase();
			return words.every((word) => text.includes(word));
		});

	return (
		<>
			<Input
				type="search"
				aria-label="Search"
				placeholder="Search"
				value={search}
				onChange={(event) => setSearch(event.target.value)}
			/>
			{shown.length === 0 ? (
				<p className="text-sm text-muted-foreground">
					Nothing matches this search.
				</p>
			) : (
				<ul className="-mx-4 divide-y overflow-y-auto border-y">
					{shown.map(({ item, row }) => (
						<li
							key={row.key}
							className="flex items-center justify-between gap-3 px-4 py-2.5"
						>
							<div className="min-w-0 wrap-anywhere">
								<p className="font-medium">{row.title}</p>
								<p className="text-muted-foreground">
									{row.detail}
								</p>
							</div>
							<Button
								variant="outline"
								size="lg"
								aria-label={`${pickLabel} ${row.title}`}
								disabled={isBusy}
								onClick={() => onPick(item)}
							>
								{pickLabel}
							</Button>
						</li>
					))}
				</ul>
			)}
		</>
	);
}

/** How an inventory item appears in a picker. */
export function describeInventoryItem(item: InventoryItem): PickerRow {
	const type =
		item.itemType === "device"
			? `${deviceTypeLabels[item.deviceType]}${item.isScrap ? ", scrap" : ""} · `
			: "";
	return {
		key: item.itemId,
		title: item.title,
		detail: `${type}${formatCents(item.cost)} · ${item.purchase.title}, ${formatDate(item.purchase.purchaseDate)}`,
		extraText: item.itemType === "part" ? undefined : item.note,
	};
}
