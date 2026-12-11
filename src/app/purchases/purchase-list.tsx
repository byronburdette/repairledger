"use client";

import { useQuery } from "convex/react";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import { EmptyState } from "@/components/empty-state";
import { formatDate } from "@/lib/dates";
import { marketLabels } from "@/lib/options";
import { itemSummary } from "./item-summary";

export function PurchaseList() {
	const purchases = useQuery(api.purchase.list);

	// Returning early keeps the loading and empty cases out of the main view.
	if (purchases === undefined) {
		return <p className="text-sm text-muted-foreground">Loading…</p>;
	}
	if (purchases.length === 0)
		return <EmptyState>No purchases yet.</EmptyState>;

	return (
		<ul className="divide-y overflow-hidden rounded-xl border bg-card">
			{purchases.map((purchase) => (
				<li key={purchase._id}>
					<Link
						href={`/purchases/${purchase._id}`}
						className="flex items-center gap-3 px-4 py-3 transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
					>
						<div className="min-w-0 flex-1">
							<p className="truncate font-medium">
								{purchase.title}
							</p>
							<p className="text-sm text-muted-foreground">
								{purchase.isConsumable
									? "Consumable"
									: itemSummary(purchase.itemCounts)}
							</p>
							<p className="text-sm text-muted-foreground">
								{formatDate(purchase.purchaseDate)} ·{" "}
								{marketLabels[purchase.market]}
							</p>
						</div>
						<p className="shrink-0 font-medium tabular-nums">
							{formatCents(purchase.cost)}
						</p>
						<ChevronRight
							aria-hidden
							className="size-4 shrink-0 text-muted-foreground"
						/>
					</Link>
				</li>
			))}
		</ul>
	);
}
