"use client";

import { useQuery } from "convex/react";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import { EmptyState } from "@/components/empty-state";
import { deviceTypeLabels } from "@/lib/options";

export function RepairList() {
	const repairs = useQuery(api.repair.list);

	if (repairs === undefined) {
		return <p className="text-sm text-muted-foreground">Loading…</p>;
	}
	if (repairs.length === 0) return <EmptyState>No repairs yet.</EmptyState>;

	return (
		<ul className="divide-y overflow-hidden rounded-xl border bg-card">
			{repairs.map((repair) => (
				<li key={repair._id}>
					<Link
						href={`/repairs/${repair._id}`}
						className="flex items-center gap-3 px-4 py-3 transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
					>
						<div className="min-w-0 flex-1">
							<p className="truncate font-medium">
								{repair.title}
							</p>
							<p className="text-sm text-muted-foreground">
								{deviceTypeLabels[repair.deviceType]} ·{" "}
								{repair.partCount}{" "}
								{repair.partCount === 1 ? "part" : "parts"}
							</p>
							{/* Step 13 works out the real status. */}
							<p className="text-sm text-muted-foreground">
								Pending
							</p>
						</div>
						<p className="shrink-0 font-medium tabular-nums">
							{formatCents(repair.cost)}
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
