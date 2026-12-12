"use client";

import { useMutation, useQuery } from "convex/react";
import { Pencil } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import { costShares } from "@convex/lib/sale";
import { BackLink } from "@/components/back-link";
import { DeleteButton } from "@/components/delete-button";
import { Fact } from "@/components/fact";
import { PageHeader } from "@/components/page-header";
import { TextLink } from "@/components/text-link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { lineTypeLabels, marketLabels } from "@/lib/options";
import { lineName, saleName } from "@/lib/sale-names";
import { cn } from "@/lib/utils";
import {
	lineDetail,
	type LoadedLine,
	type LoadedSale,
} from "../_form/sale-schema";
import { MarkSold } from "./mark-sold";
import { SaleNotFound } from "./sale-not-found";

export function SaleDetail({ saleId }: { saleId: string }) {
	const result = useQuery(api.sale.get, { saleId });
	const deleteSale = useMutation(api.sale.remove);
	const [isDeleting, setIsDeleting] = useState(false);

	return (
		<>
			<BackLink href="/sales">Sales</BackLink>
			{result === undefined || (result === null && isDeleting) ? (
				<p className="text-sm text-muted-foreground">
					{isDeleting ? "Deleting…" : "Loading…"}
				</p>
			) : result === null ? (
				<SaleNotFound />
			) : (
				<>
					<SaleView {...result} />
					<div className="mt-8 flex">
						<DeleteButton
							label="sale"
							title={saleName(result.lines)}
							description="Repairs go back to pending, and items sold as they were go back to being available."
							listHref="/sales"
							isDeleting={isDeleting}
							setIsDeleting={setIsDeleting}
							onDelete={() =>
								deleteSale({ saleId: result.sale._id })
							}
						/>
					</div>
				</>
			)}
		</>
	);
}

function SaleView({ sale, lines }: LoadedSale) {
	const prices = lines.map((line) => line.price);
	const total = prices.reduce((sum, price) => sum + price, 0);
	const net = total - sale.fees - sale.shippingCost;
	const shares = costShares(sale, prices);

	return (
		<>
			<PageHeader
				title={saleName(lines)}
				actions={
					<>
						{!sale.saleDate && <MarkSold saleId={sale._id} />}
						<Button asChild variant="outline" size="lg">
							<Link href={`/sales/${sale._id}/edit`}>
								<Pencil /> Edit
							</Link>
						</Button>
					</>
				}
			/>
			<div className="flex flex-col gap-6">
				<Card>
					<CardContent>
						<dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
							<Fact label="Status">
								{sale.saleDate
									? `Sold ${formatDate(sale.saleDate)}`
									: "Listed"}
							</Fact>
							<Fact label="Market">
								{marketLabels[sale.market]}
							</Fact>
							{sale.customer && (
								<Fact label="Customer">{sale.customer}</Fact>
							)}
							<Fact label="Total">
								<span className="font-medium tabular-nums">
									{formatCents(total)}
								</span>
							</Fact>
							<Fact label="Fees">
								<span className="tabular-nums">
									{formatCents(sale.fees)}
								</span>
							</Fact>
							<Fact label="Shipping cost">
								<span className="tabular-nums">
									{formatCents(sale.shippingCost)}
								</span>
							</Fact>
							<Fact label="You get">
								<span
									className={cn(
										"font-medium tabular-nums",
										net < 0 && "text-destructive",
									)}
								>
									{formatCents(net)}
								</span>
							</Fact>
						</dl>
					</CardContent>
				</Card>

				<section aria-label="Items">
					<h2 className="mb-2 px-1 text-lg font-semibold">
						Items{" "}
						<span className="font-normal text-muted-foreground">
							{lines.length}
						</span>
					</h2>
					<ul className="divide-y rounded-xl border bg-card">
						{lines.map((line, index) => (
							<LineRow
								key={line.saleItemId}
								line={line}
								share={shares[index]}
							/>
						))}
					</ul>
				</section>
			</div>
		</>
	);
}

function LineRow({ line, share }: { line: LoadedLine; share: number }) {
	// Repairs link to the repair; everything else to where it was bought.
	const href =
		line.lineType === "repair"
			? `/repairs/${line.itemId}`
			: `/purchases/${line.purchase?._id}`;
	return (
		<li className="flex items-start justify-between gap-3 px-4 py-3">
			<div className="min-w-0 flex-1 wrap-anywhere">
				<p className="text-sm text-muted-foreground">
					{lineTypeLabels[line.lineType]}
				</p>
				<p className="font-medium">
					<TextLink href={href}>{lineName(line)}</TextLink>
				</p>
				<p className="text-sm text-muted-foreground">
					{lineDetail(line)}
				</p>
				{line.note && line.lineType !== "scrap" && (
					<p className="text-sm">{line.note}</p>
				)}
			</div>
			<div className="shrink-0 text-right">
				<p className="font-medium tabular-nums">
					{formatCents(line.price)}
				</p>
				{share > 0 && (
					<p className="text-sm text-muted-foreground tabular-nums">
						−{formatCents(share)} fees
					</p>
				)}
			</div>
		</li>
	);
}
