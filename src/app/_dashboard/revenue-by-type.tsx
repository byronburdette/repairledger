import type { Figures } from "@convex/lib/figures";
import { formatCents } from "@convex/lib/money";
import { Section } from "./section";

const labels: Record<keyof Figures["revenueByType"], string> = {
	repair: "Repairs",
	device: "Devices",
	part: "Parts",
	tool: "Tools",
	scrap: "Scrap parts",
};

// A bar per line type, largest first, with its name and amount above it.
// Plain HTML instead of a chart library: five rows don't need axes, and every
// value stays readable without hovering.
export function RevenueByType({
	revenue,
}: {
	revenue: Figures["revenueByType"];
}) {
	const rows = Object.entries(labels)
		.map(([type, label]) => ({
			type,
			label,
			cents: revenue[type as keyof typeof labels],
		}))
		.sort((a, b) => b.cents - a.cents);
	const total = rows.reduce((sum, row) => sum + row.cents, 0);
	const largest = rows[0].cents;

	return (
		<Section
			title="Revenue by type"
			summary={`${formatCents(total)} from completed sales`}
		>
			<ul className="flex flex-col gap-4 rounded-xl border bg-card p-4">
				{rows.map((row) => {
					const share = total
						? Math.round((row.cents / total) * 100)
						: 0;
					return (
						<li key={row.type} className="text-sm">
							<div className="flex items-baseline justify-between gap-3">
								<span>{row.label}</span>
								<span className="tabular-nums">
									{formatCents(row.cents)}
									<span className="ml-1.5 inline-block w-9 text-right text-muted-foreground">
										{share}%
									</span>
								</span>
							</div>
							{/* The bar sits under its name, so it gets the full
							    width on a phone too. Its length is relative to the
							    largest amount. */}
							<div aria-hidden className="mt-1.5 h-2.5">
								{row.cents > 0 && (
									<div
										className="h-full rounded-r-sm bg-chart-1"
										style={{
											width: `${(row.cents / largest) * 100}%`,
										}}
									/>
								)}
							</div>
						</li>
					);
				})}
			</ul>
		</Section>
	);
}
