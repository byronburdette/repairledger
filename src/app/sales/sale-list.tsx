"use client";

import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import { EmptyState } from "@/components/empty-state";
import { formatDate } from "@/lib/dates";
import { marketLabels } from "@/lib/options";

// A simple list for now. Step 12 adds each sale's items and editing.
export function SaleList() {
	const sales = useQuery(api.sale.list);

	if (sales === undefined) {
		return <p className="text-sm text-muted-foreground">Loading…</p>;
	}
	if (sales.length === 0) return <EmptyState>No sales yet.</EmptyState>;

	return (
		<ul className="divide-y rounded-xl border bg-card">
			{sales.map((sale) => (
				<li
					key={sale._id}
					className="flex items-center justify-between gap-4 px-4 py-3"
				>
					<div className="min-w-0">
						<p className="font-medium">
							{sale.saleDate
								? `Sold ${formatDate(sale.saleDate)}`
								: "Listed"}
						</p>
						<p className="truncate text-sm text-muted-foreground">
							{sale.lineCount}{" "}
							{sale.lineCount === 1 ? "item" : "items"} ·{" "}
							{marketLabels[sale.market]}
							{sale.customer && ` · ${sale.customer}`}
						</p>
					</div>
					<p className="shrink-0 font-medium tabular-nums">
						{formatCents(sale.total)}
					</p>
				</li>
			))}
		</ul>
	);
}
