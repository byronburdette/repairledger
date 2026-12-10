"use client";

import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import { EmptyState } from "@/components/empty-state";
import { formatDate } from "@/lib/dates";
import { marketLabels } from "@/lib/options";

// A simple list for now. Step 6 adds item summaries and detail pages.
export function PurchaseList() {
	const purchases = useQuery(api.purchase.list);

	// Returning early keeps the loading and empty cases out of the main view.
	if (purchases === undefined) {
		return <p className="text-sm text-muted-foreground">Loading…</p>;
	}
	if (purchases.length === 0)
		return <EmptyState>No purchases yet.</EmptyState>;

	return (
		<ul className="divide-y rounded-xl border bg-card">
			{purchases.map((purchase) => (
				<li
					key={purchase._id}
					className="flex items-center justify-between gap-4 px-4 py-3"
				>
					<div className="min-w-0">
						<p className="truncate font-medium">{purchase.title}</p>
						<p className="text-sm text-muted-foreground">
							{formatDate(purchase.purchaseDate)} ·{" "}
							{marketLabels[purchase.market]}
							{purchase.isConsumable && " · Consumable"}
						</p>
					</div>
					<p className="shrink-0 font-medium tabular-nums">
						{formatCents(purchase.cost)}
					</p>
				</li>
			))}
		</ul>
	);
}
