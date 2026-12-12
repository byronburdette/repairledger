"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { ProfitOverTime } from "./profit-over-time";
import { RepairProfits } from "./repair-profits";
import { RevenueByType } from "./revenue-by-type";
import { ScrapResults } from "./scrap-results";

export function Dashboard() {
	// Read once when the page opens. A function passed to useState runs only
	// on the first render, so the date doesn't change while the page is open.
	const [asOf] = useState(today);
	const figures = useQuery(api.dashboard.figures, { asOf });

	if (figures === undefined) {
		return <p className="text-sm text-muted-foreground">Loading…</p>;
	}
	if (figures.totalInvested === 0 && figures.totalSales === 0) {
		return (
			<EmptyState>
				Add a purchase, and your totals and profit will appear here.
			</EmptyState>
		);
	}

	return (
		<div className="flex flex-col gap-8">
			<section aria-label="Totals" className="flex flex-col gap-4">
				<Card>
					<CardContent>
						<p className="text-sm text-muted-foreground">Profit</p>
						<p
							className={cn(
								"text-4xl font-semibold tracking-tight sm:text-5xl",
								figures.profit < 0 && "text-destructive",
							)}
						>
							{formatCents(figures.profit)}
						</p>
						<p className="mt-1 text-sm text-muted-foreground">
							Cash position plus inventory value. Only completed
							sales count.
						</p>
					</CardContent>
				</Card>
				<dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
					<Tile
						label="Cash position"
						cents={figures.cashPosition}
						hint="Sales, less fees, shipping and every purchase"
					/>
					<Tile
						label="Inventory value"
						cents={figures.inventoryValue}
						hint="Cost of devices and parts not yet sold"
					/>
					<Tile
						label="Total sales"
						cents={figures.totalSales}
						hint="Completed sales, before fees"
					/>
					<Tile
						label="Total invested"
						cents={figures.totalInvested}
						hint="Every purchase"
					/>
					<Tile
						label="Fees and shipping"
						cents={figures.fees + figures.shippingCost}
						hint={`Fees ${formatCents(figures.fees)} · shipping ${formatCents(figures.shippingCost)}`}
					/>
					<Tile
						label="Overhead"
						cents={figures.overhead}
						hint="Tools and consumables"
					/>
				</dl>
			</section>

			<ProfitOverTime asOf={asOf} />
			<RevenueByType revenue={figures.revenueByType} />
			<RepairProfits repairs={figures.repairs} />
			<ScrapResults devices={figures.scrapDevices} />
		</div>
	);
}

// One labelled figure. Money is shown in full, with cents. Large numbers
// use proportional digits; tabular-nums is for columns that line up.
function Tile({
	label,
	cents,
	hint,
}: {
	label: string;
	cents: number;
	hint: string;
}) {
	return (
		<div className="min-w-0 rounded-xl border bg-card p-4">
			<dt className="text-sm text-muted-foreground">{label}</dt>
			<dd
				className={cn(
					"mt-1 text-lg font-semibold wrap-anywhere sm:text-xl",
					cents < 0 && "text-destructive",
				)}
			>
				{formatCents(cents)}
			</dd>
			<dd className="mt-1 text-xs text-muted-foreground">{hint}</dd>
		</div>
	);
}
