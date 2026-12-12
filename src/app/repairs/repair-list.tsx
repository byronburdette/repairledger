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
import { deviceTypeLabels, repairStatusLabels } from "@/lib/options";
import { cn } from "@/lib/utils";

type Status = keyof typeof repairStatusLabels;

export function RepairList() {
	const repairs = useQuery(api.repair.list);
	const [status, setStatus] = useState<Status | "all">("all");

	if (repairs === undefined) {
		return <p className="text-sm text-muted-foreground">Loading…</p>;
	}
	if (repairs.length === 0) return <EmptyState>No repairs yet.</EmptyState>;

	// The status comes from the server; filtering happens here.
	const shown = repairs.filter(
		(repair) => status === "all" || repair.status === status,
	);

	return (
		<div className="flex flex-col gap-4">
			<NativeSelect
				aria-label="Status"
				className="w-full sm:w-auto"
				value={status}
				onChange={(event) =>
					setStatus(event.target.value as Status | "all")
				}
			>
				<NativeSelectOption value="all">All repairs</NativeSelectOption>
				{Object.entries(repairStatusLabels).map(([value, label]) => (
					<NativeSelectOption key={value} value={value}>
						{label}
					</NativeSelectOption>
				))}
			</NativeSelect>
			{shown.length === 0 ? (
				<EmptyState>
					No {repairStatusLabels[status as Status].toLowerCase()}{" "}
					repairs.
				</EmptyState>
			) : (
				<ul className="divide-y overflow-hidden rounded-xl border bg-card">
					{shown.map((repair) => (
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
										{repair.partCount === 1
											? "part"
											: "parts"}
									</p>
									<p className="text-sm text-muted-foreground">
										{repairStatusLabels[repair.status]}
									</p>
								</div>
								<div className="shrink-0 text-right">
									<p className="font-medium tabular-nums">
										{formatCents(repair.cost)}
									</p>
									{repair.profit !== undefined && (
										<p
											className={cn(
												"text-sm tabular-nums",
												repair.profit < 0
													? "text-destructive"
													: "text-muted-foreground",
											)}
										>
											{repair.status === "sold"
												? "Profit"
												: "Expected"}{" "}
											{formatCents(repair.profit)}
										</p>
									)}
								</div>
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
