"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import { EmptyState } from "@/components/empty-state";
import { filterItems, noFilters, type Filters } from "@/lib/filter-items";
import { InventoryFilters } from "./inventory-filters";
import { InventoryRow } from "./inventory-row";

export function Inventory() {
	const [showDisposed, setShowDisposed] = useState(false);
	const [filters, setFilters] = useState<Filters>(noFilters);

	// Switching the query loads the other list. Convex keeps it up to date, so
	// a disposed item leaves the list without any code here to remove it.
	const items = useQuery(
		showDisposed ? api.inventory.listDisposed : api.inventory.listAvailable,
	);

	// The filtered list is calculated from the items and filters on each
	// render, instead of being kept in state of its own.
	const shown = items && filterItems(items, filters);

	return (
		<div className="flex flex-col gap-4">
			<InventoryFilters
				filters={filters}
				onChange={setFilters}
				showDisposed={showDisposed}
				onShowDisposedChange={setShowDisposed}
			/>
			{!items || !shown ? (
				<p className="text-sm text-muted-foreground">Loading…</p>
			) : items.length === 0 ? (
				<EmptyState>
					{showDisposed
						? "Nothing has been disposed of."
						: "No items in inventory yet. They appear here when you add a purchase."}
				</EmptyState>
			) : shown.length === 0 ? (
				<EmptyState>No items match these filters.</EmptyState>
			) : (
				<>
					<p
						role="status"
						className="px-1 text-sm text-muted-foreground tabular-nums"
					>
						{shown.length} {shown.length === 1 ? "item" : "items"},
						cost{" "}
						{formatCents(
							shown.reduce((sum, item) => sum + item.cost, 0),
						)}
					</p>
					<ul className="divide-y rounded-xl border bg-card">
						{shown.map((item) => (
							<InventoryRow key={item.itemId} item={item} />
						))}
					</ul>
				</>
			)}
		</div>
	);
}
