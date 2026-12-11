import { useState } from "react";
import { formatCents } from "@convex/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/dates";
import { filterItems, noFilters, type InventoryItem } from "@/lib/filter-items";
import { deviceTypeLabels } from "@/lib/options";

// React pattern: <Item extends ...> makes this component generic, like a
// generic function. If it's given parts, `onPick` receives a part.
type ItemPickerProps<Item extends InventoryItem> = {
	items: Item[] | undefined; // undefined while loading
	pickLabel: string; // the button on each row, such as "Add"
	emptyText: string;
	isBusy: boolean;
	onPick: (item: Item) => void;
};

// A searchable list of available items, each with a button to choose it.
export function ItemPicker<Item extends InventoryItem>({
	items,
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

	const shown = filterItems(items, { ...noFilters, search });
	return (
		<>
			<Input
				type="search"
				aria-label="Search"
				placeholder="Search title, note or purchase"
				value={search}
				onChange={(event) => setSearch(event.target.value)}
			/>
			{shown.length === 0 ? (
				<p className="text-sm text-muted-foreground">
					Nothing matches this search.
				</p>
			) : (
				<ul className="-mx-4 divide-y overflow-y-auto border-y">
					{shown.map((item) => (
						<li
							key={item.itemId}
							className="flex items-center justify-between gap-3 px-4 py-2.5"
						>
							<div className="min-w-0 wrap-anywhere">
								<p className="font-medium">{item.title}</p>
								<p className="text-muted-foreground">
									{item.itemType === "device" &&
										`${deviceTypeLabels[item.deviceType]} · `}
									{formatCents(item.cost)} ·{" "}
									{item.purchase.title},{" "}
									{formatDate(item.purchase.purchaseDate)}
								</p>
							</div>
							<Button
								variant="outline"
								size="lg"
								aria-label={`${pickLabel} ${item.title}`}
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
