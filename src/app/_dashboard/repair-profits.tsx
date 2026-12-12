import type { Figures } from "@convex/lib/figures";
import { formatCents } from "@convex/lib/money";
import { EmptyState } from "@/components/empty-state";
import { TextLink } from "@/components/text-link";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Section } from "./section";

export function RepairProfits({ repairs }: { repairs: Figures["repairs"] }) {
	const total = repairs.reduce((sum, repair) => sum + repair.profit, 0);
	return (
		<Section
			title="Profit per repair"
			summary={
				repairs.length > 0 &&
				`${repairs.length} sold · ${formatCents(total)} in all · ${formatCents(Math.round(total / repairs.length))} on average`
			}
		>
			{repairs.length === 0 ? (
				<EmptyState>No repairs sold yet.</EmptyState>
			) : (
				<ul className="divide-y rounded-xl border bg-card">
					{repairs.map((repair) => (
						<li
							key={repair.repairId}
							className="flex items-start justify-between gap-3 px-4 py-3"
						>
							<div className="min-w-0 wrap-anywhere">
								<p className="font-medium">
									<TextLink
										href={`/repairs/${repair.repairId}`}
									>
										{repair.title}
									</TextLink>
								</p>
								<p className="text-sm text-muted-foreground">
									Sold {formatDate(repair.saleDate)} for{" "}
									{formatCents(repair.price)} · cost{" "}
									{formatCents(repair.cost)}
									{repair.share > 0 &&
										` · fees ${formatCents(repair.share)}`}
								</p>
							</div>
							<p
								className={cn(
									"shrink-0 font-medium tabular-nums",
									repair.profit < 0 && "text-destructive",
								)}
							>
								{formatCents(repair.profit)}
							</p>
						</li>
					))}
				</ul>
			)}
		</Section>
	);
}
