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

// A table for now; step 15 adds a chart of the same numbers.
export function RevenueByType({
	revenue,
}: {
	revenue: Figures["revenueByType"];
}) {
	const total = Object.values(revenue).reduce((sum, cents) => sum + cents, 0);
	return (
		<Section title="Revenue by type">
			<table className="w-full overflow-hidden rounded-xl border bg-card text-sm">
				<tbody className="divide-y">
					{Object.entries(labels).map(([type, label]) => {
						const cents = revenue[type as keyof typeof labels];
						return (
							<tr key={type}>
								<th
									scope="row"
									className="px-4 py-2.5 text-left font-normal"
								>
									{label}
								</th>
								<td className="px-4 py-2.5 text-right text-muted-foreground tabular-nums">
									{total
										? Math.round((cents / total) * 100)
										: 0}
									%
								</td>
								<td className="w-1/3 px-4 py-2.5 text-right tabular-nums">
									{formatCents(cents)}
								</td>
							</tr>
						);
					})}
				</tbody>
				<tfoot className="border-t font-semibold">
					<tr>
						<th scope="row" className="px-4 py-2.5 text-left">
							Total
						</th>
						<td />
						<td className="px-4 py-2.5 text-right tabular-nums">
							{formatCents(total)}
						</td>
					</tr>
				</tfoot>
			</table>
		</Section>
	);
}
