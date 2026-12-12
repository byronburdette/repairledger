"use client";

import { useQuery } from "convex/react";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import { EmptyState } from "@/components/empty-state";
import {
	NativeSelect,
	NativeSelectOption,
} from "@/components/ui/native-select";
import { formatDate } from "@/lib/dates";
import { marketLabels } from "@/lib/options";
import { lineName } from "@/lib/sale-names";

type Status = "all" | "listed" | "sold";

export function SaleList() {
	const sales = useQuery(api.sale.list);
	const [status, setStatus] = useState<Status>("all");

	if (sales === undefined) {
		return <p className="text-sm text-muted-foreground">Loading…</p>;
	}
	if (sales.length === 0) return <EmptyState>No sales yet.</EmptyState>;

	// Filtering here, in the browser: the list already holds every sale.
	const shown = sales.filter(
		(sale) =>
			status === "all" || (status === "sold") === Boolean(sale.saleDate),
	);

	return (
		<div className="flex flex-col gap-4">
			<NativeSelect
				aria-label="Status"
				className="w-full sm:w-auto"
				value={status}
				onChange={(event) => setStatus(event.target.value as Status)}
			>
				<NativeSelectOption value="all">All sales</NativeSelectOption>
				<NativeSelectOption value="listed">Listed</NativeSelectOption>
				<NativeSelectOption value="sold">Sold</NativeSelectOption>
			</NativeSelect>
			{shown.length === 0 ? (
				<EmptyState>
					{status === "listed"
						? "Nothing listed."
						: "Nothing sold yet."}
				</EmptyState>
			) : (
				<ul className="divide-y overflow-hidden rounded-xl border bg-card">
					{shown.map((sale) => (
						<li key={sale._id}>
							<Link
								href={`/sales/${sale._id}`}
								className="flex items-center gap-3 px-4 py-3 transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
							>
								<div className="min-w-0 flex-1">
									<p className="truncate font-medium">
										{sale.lines.map(lineName).join(", ")}
									</p>
									<p className="truncate text-sm text-muted-foreground">
										{sale.saleDate
											? `Sold ${formatDate(sale.saleDate)}`
											: "Listed"}{" "}
										· {marketLabels[sale.market]}
										{sale.customer && ` · ${sale.customer}`}
									</p>
								</div>
								<p className="shrink-0 font-medium tabular-nums">
									{formatCents(sale.total)}
								</p>
								<ChevronRight
									aria-hidden
									className="size-4 shrink-0 text-muted-foreground"
								/>
							</Link>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
