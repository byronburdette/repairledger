"use client";

import { useQuery } from "convex/react";
import {
	CartesianGrid,
	Line,
	LineChart,
	ReferenceLine,
	Tooltip,
	XAxis,
	YAxis,
	type TooltipContentProps,
} from "recharts";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { axisDollars, niceTicks } from "@/lib/chart-ticks";
import { Section } from "./section";

type Point = NonNullable<
	ReturnType<typeof useQuery<typeof api.dashboard.history>>
>[number];

// Tells the chart which color each series uses. ChartContainer turns it into
// a CSS variable, --color-profit, that follows the light or dark theme.
const config = {
	profit: { label: "Profit", color: "var(--chart-1)" },
} satisfies ChartConfig;

const monthFormat = new Intl.DateTimeFormat("en-US", {
	month: "short",
	timeZone: "UTC",
});
const longMonthFormat = new Intl.DateTimeFormat("en-US", {
	month: "long",
	year: "numeric",
	timeZone: "UTC",
});
const toDate = (month: string) => new Date(`${month}-01T00:00:00Z`);

// "Dec", with the year added in January and on the first month shown.
function shortMonth(month: string, index: number) {
	const name = monthFormat.format(toDate(month));
	return index === 0 || month.endsWith("-01")
		? `${name} ${month.slice(0, 4)}`
		: name;
}

export function ProfitOverTime({ asOf }: { asOf: string }) {
	const history = useQuery(api.dashboard.history, { asOf });

	return (
		<Section title="Profit at the end of each month">
			<div className="rounded-xl border bg-card p-4">
				{history === undefined ? (
					<p className="h-64 text-sm text-muted-foreground">
						Loading…
					</p>
				) : (
					<>
						<ProfitChart history={history} />
						<HistoryTable history={history} />
					</>
				)}
			</div>
		</Section>
	);
}

function ProfitChart({ history }: { history: Point[] }) {
	const last = history.length - 1;
	const ticks = niceTicks(history.map((point) => point.profit));
	return (
		// The height includes the axis labels, so nothing gets cut off.
		<ChartContainer config={config} className="aspect-auto h-64 w-full">
			<LineChart
				data={history}
				accessibilityLayer
				margin={{ top: 12, right: 64, bottom: 0, left: 4 }}
			>
				<CartesianGrid vertical={false} stroke="var(--border)" />
				<XAxis
					dataKey="month"
					tickLine={false}
					axisLine={false}
					tickMargin={8}
					minTickGap={16}
					tickFormatter={shortMonth}
				/>
				<YAxis
					tickLine={false}
					axisLine={false}
					width={56}
					ticks={ticks}
					domain={[ticks[0], ticks.at(-1)!]}
					tickFormatter={axisDollars}
				/>
				{/* Profit can go below zero, so zero gets its own line. */}
				<ReferenceLine
					y={0}
					stroke="var(--muted-foreground)"
					strokeOpacity={0.5}
				/>
				<Tooltip
					cursor={{
						stroke: "var(--muted-foreground)",
						strokeWidth: 1,
					}}
					content={(props) => <ProfitTooltip {...props} />}
				/>
				<Line
					dataKey="profit"
					type="linear"
					stroke="var(--color-profit)"
					strokeWidth={2}
					strokeLinejoin="round"
					strokeLinecap="round"
					isAnimationActive={false}
					// Only the latest month gets a dot and a label.
					dot={(props) =>
						props.index === last ? (
							<EndDot
								key="end"
								x={props.cx}
								y={props.cy}
								value={history[last].profit}
							/>
						) : (
							<g key={props.index} />
						)
					}
					activeDot={{
						r: 5,
						fill: "var(--color-profit)",
						stroke: "var(--card)",
						strokeWidth: 2,
					}}
				/>
			</LineChart>
		</ChartContainer>
	);
}

function EndDot({ x, y, value }: { x?: number; y?: number; value: number }) {
	if (x === undefined || y === undefined) return null;
	return (
		<g>
			<circle
				cx={x}
				cy={y}
				r={4}
				fill="var(--color-profit)"
				stroke="var(--card)"
				strokeWidth={2}
			/>
			<text
				data-slot="end-label"
				x={x + 8}
				y={y}
				dominantBaseline="middle"
				className="fill-foreground text-xs font-medium"
			>
				{formatCents(value)}
			</text>
		</g>
	);
}

// The value first and strong, then the month. A short line in the series
// color says which line it belongs to.
function ProfitTooltip({ active, payload }: TooltipContentProps) {
	const point = payload?.[0]?.payload as Point | undefined;
	if (!active || !point) return null;
	return (
		<div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
			<p className="flex items-center gap-2">
				<span
					aria-hidden
					className="h-0.5 w-3 rounded-full bg-chart-1"
				/>
				<span className="text-sm font-semibold tabular-nums">
					{formatCents(point.profit)}
				</span>
				<span className="text-muted-foreground">profit</span>
			</p>
			<p className="mt-1 text-muted-foreground">
				{longMonthFormat.format(toDate(point.month))}
				{point.asOf.endsWith(daysIn(point.month)) ? "" : " so far"}
			</p>
			<p className="mt-1 text-muted-foreground tabular-nums">
				Cash {formatCents(point.cashPosition)} · inventory{" "}
				{formatCents(point.inventoryValue)}
			</p>
		</div>
	);
}

function daysIn(month: string) {
	const date = toDate(month);
	return String(
		new Date(
			Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
		).getUTCDate(),
	);
}

// The same numbers as a table, for reading exact values or with a screen
// reader. <details> shows and hides it without any React state.
function HistoryTable({ history }: { history: Point[] }) {
	return (
		<details className="mt-3 text-sm">
			<summary className="cursor-pointer text-muted-foreground hover:text-foreground">
				Show as a table
			</summary>
			<div className="mt-2 overflow-x-auto">
				<table className="w-full tabular-nums">
					<thead className="text-muted-foreground">
						<tr>
							<th className="py-1.5 pr-4 text-left font-normal">
								Month
							</th>
							<th className="py-1.5 pr-4 text-right font-normal">
								Cash
							</th>
							<th className="py-1.5 pr-4 text-right font-normal">
								Inventory
							</th>
							<th className="py-1.5 text-right font-normal">
								Profit
							</th>
						</tr>
					</thead>
					<tbody className="divide-y">
						{[...history].reverse().map((point) => (
							<tr key={point.month}>
								<th
									scope="row"
									className="py-1.5 pr-4 text-left font-normal"
								>
									{longMonthFormat.format(
										toDate(point.month),
									)}
								</th>
								<td className="py-1.5 pr-4 text-right">
									{formatCents(point.cashPosition)}
								</td>
								<td className="py-1.5 pr-4 text-right">
									{formatCents(point.inventoryValue)}
								</td>
								<td className="py-1.5 text-right font-medium">
									{formatCents(point.profit)}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</details>
	);
}
