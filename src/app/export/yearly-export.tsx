"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Download } from "lucide-react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import { EmptyState } from "@/components/empty-state";
import { Fact } from "@/components/fact";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	NativeSelect,
	NativeSelectOption,
} from "@/components/ui/native-select";
import { downloadCsv, money, toCsv } from "@/lib/csv";
import { today } from "@/lib/dates";
import { deviceTypeLabels, lineTypeLabels, marketLabels } from "@/lib/options";

type Report = FunctionReturnType<typeof api.report.year>;

export function YearlyExport() {
	const years = useQuery(api.report.years);
	// null until a year is picked; until then, last year if it has records
	// (the usual one at tax time), or else the newest.
	const [picked, setPicked] = useState<number | null>(null);
	const lastYear = Number(today().slice(0, 4)) - 1;
	const year = picked ?? (years?.includes(lastYear) ? lastYear : years?.[0]);
	// "skip" leaves the query unsent until there's a year to ask about.
	const report = useQuery(
		api.report.year,
		year === undefined ? "skip" : { year },
	);

	if (years === undefined) {
		return <p className="text-sm text-muted-foreground">Loading…</p>;
	}
	if (years.length === 0) {
		return <EmptyState>Nothing to export yet.</EmptyState>;
	}

	return (
		<div className="flex flex-col gap-6">
			<NativeSelect
				aria-label="Year"
				className="w-full sm:w-auto"
				value={year}
				onChange={(event) => setPicked(Number(event.target.value))}
			>
				{years.map((option) => (
					<NativeSelectOption key={option} value={option}>
						{option}
					</NativeSelectOption>
				))}
			</NativeSelect>
			{report === undefined || report.year !== year ? (
				<p className="text-sm text-muted-foreground">Loading…</p>
			) : (
				<YearView report={report} />
			)}
		</div>
	);
}

function YearView({ report }: { report: Report }) {
	const { year, summary } = report;
	const files = [
		{
			label: "Purchases",
			detail: `${report.purchases.length} ${report.purchases.length === 1 ? "purchase" : "purchases"}`,
			fileName: `repair-ledger-${year}-purchases.csv`,
			build: () => purchasesCsv(report),
		},
		{
			label: "Sales",
			detail: `${report.sales.length} sold ${report.sales.length === 1 ? "item" : "items"}`,
			fileName: `repair-ledger-${year}-sales.csv`,
			build: () => salesCsv(report),
		},
		{
			label: `Inventory on Dec 31`,
			detail: `${report.inventory.length} ${report.inventory.length === 1 ? "item" : "items"}`,
			fileName: `repair-ledger-${year}-inventory.csv`,
			build: () => inventoryCsv(report),
		},
	];

	return (
		<>
			<Card>
				<CardContent>
					<dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
						<Fact label="Purchases">
							<Amount cents={summary.purchases} />
						</Fact>
						<Fact label="Sales">
							<Amount cents={summary.sales} />
						</Fact>
						<Fact label="Fees and shipping">
							<Amount cents={summary.feesAndShipping} />
						</Fact>
						<Fact label={`Inventory on Jan 1`}>
							<Amount cents={summary.openingInventory} />
						</Fact>
						<Fact label={`Inventory on Dec 31`}>
							<Amount cents={summary.closingInventory} />
						</Fact>
					</dl>
				</CardContent>
			</Card>

			<section aria-label="Files">
				<h2 className="mb-2 px-1 text-lg font-semibold">Files</h2>
				<ul className="divide-y rounded-xl border bg-card">
					{files.map((file) => (
						<li
							key={file.label}
							className="flex items-center justify-between gap-3 px-4 py-3"
						>
							<div className="min-w-0">
								<p className="font-medium">{file.label}</p>
								<p className="text-sm text-muted-foreground">
									{file.detail}
								</p>
							</div>
							<Button
								variant="outline"
								size="lg"
								aria-label={`Download ${file.label.toLowerCase()} CSV`}
								onClick={() =>
									downloadCsv(file.fileName, file.build())
								}
							>
								<Download /> CSV
							</Button>
						</li>
					))}
				</ul>
			</section>

			<div className="flex flex-col gap-1 px-1 text-sm text-muted-foreground">
				<p>
					Sales count only once they have a sale date in {year}.
					Listed items are still in inventory.
				</p>
				<p>
					Inventory is the cost of devices and parts not yet sold or
					disposed of. Tools and consumables are overhead, so
					they&apos;re in purchases but not in inventory.
				</p>
			</div>
		</>
	);
}

function Amount({ cents }: { cents: number }) {
	return <span className="font-medium">{formatCents(cents)}</span>;
}

function purchasesCsv({ purchases }: Report) {
	const total = purchases.reduce((sum, row) => sum + row.cost, 0);
	return toCsv(
		[
			"Date",
			"Title",
			"Market",
			"Seller",
			"Consumable",
			"Items",
			"Cost",
			"Listing URL",
		],
		[
			...purchases.map((row) => [
				row.purchaseDate,
				row.title,
				marketLabels[row.market],
				row.seller,
				row.isConsumable ? "Yes" : "No",
				row.items,
				money(row.cost),
				row.listingUrl,
			]),
			["Total", "", "", "", "", "", money(total), ""],
		],
	);
}

function salesCsv({ sales }: Report) {
	const total = (key: "price" | "share" | "net") =>
		money(sales.reduce((sum, row) => sum + row[key], 0));
	return toCsv(
		[
			"Date",
			"Market",
			"Customer",
			"Type",
			"Item",
			"Note",
			"Price",
			"Fees and shipping",
			"Net",
		],
		[
			...sales.map((row) => [
				row.saleDate,
				marketLabels[row.market],
				row.customer,
				lineTypeLabels[row.lineType],
				row.item,
				row.note,
				money(row.price),
				money(row.share),
				money(row.net),
			]),
			[
				"Total",
				"",
				"",
				"",
				"",
				"",
				total("price"),
				total("share"),
				total("net"),
			],
		],
	);
}

function inventoryCsv({ inventory }: Report) {
	const total = inventory.reduce((sum, row) => sum + row.cost, 0);
	return toCsv(
		[
			"Purchase date",
			"Purchase",
			"Type",
			"Device type",
			"Scrap",
			"Title",
			"Cost",
		],
		[
			...inventory.map((row) => [
				row.purchaseDate,
				row.purchaseTitle,
				row.itemType === "device" ? "Device" : "Part",
				row.deviceType && deviceTypeLabels[row.deviceType],
				row.isScrap ? "Yes" : "No",
				row.title,
				money(row.cost),
			]),
			["Total", "", "", "", "", "", money(total)],
		],
	);
}
