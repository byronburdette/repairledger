"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { deviceTypeLabels, marketLabels } from "@/lib/options";
import { ItemSection } from "./item-section";

export function PurchaseDetail({ purchaseId }: { purchaseId: string }) {
	// undefined while loading, null when there's no such purchase.
	const result = useQuery(api.purchase.get, { purchaseId });

	return (
		<>
			<Link
				href="/purchases"
				className="mb-2 inline-flex h-10 items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				<ArrowLeft aria-hidden className="size-4" /> Purchases
			</Link>
			{result === undefined ? (
				<p className="text-sm text-muted-foreground">Loading…</p>
			) : result === null ? (
				<>
					<PageHeader title="Purchase not found" />
					<EmptyState>
						This purchase doesn&apos;t exist. It may have been
						deleted.
					</EmptyState>
				</>
			) : (
				<PurchaseView {...result} />
			)}
		</>
	);
}

// The type of a loaded purchase, taken from what the query returns, so it
// can't drift from the server code.
type LoadedPurchase = NonNullable<FunctionReturnType<typeof api.purchase.get>>;

function PurchaseView({ purchase, devices, parts, tools }: LoadedPurchase) {
	return (
		<>
			<PageHeader title={purchase.title} />
			<div className="flex flex-col gap-6">
				<Card>
					<CardContent>
						{/* dl/dt/dd is HTML's list of labels and values. */}
						<dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
							<Fact label="Total cost">
								<span className="font-medium tabular-nums">
									{formatCents(purchase.cost)}
								</span>
							</Fact>
							<Fact label="Purchase date">
								{formatDate(purchase.purchaseDate)}
							</Fact>
							<Fact label="Market">
								{marketLabels[purchase.market]}
							</Fact>
							{purchase.seller && (
								<Fact label="Seller">{purchase.seller}</Fact>
							)}
							{purchase.listingUrl && (
								<Fact label="Listing">
									<a
										href={purchase.listingUrl}
										target="_blank"
										rel="noreferrer"
										className="inline-flex items-center gap-1.5 text-primary underline underline-offset-4"
									>
										Open listing
										<ExternalLink
											aria-hidden
											className="size-3.5"
										/>
									</a>
								</Fact>
							)}
						</dl>
					</CardContent>
				</Card>

				{purchase.isConsumable ? (
					<EmptyState>
						Consumable: counted as overhead, with no items in
						inventory.
					</EmptyState>
				) : (
					<>
						<ItemSection
							title="Devices"
							items={devices.map((device) => ({
								...device,
								label: deviceTypeLabels[device.type],
							}))}
						/>
						<ItemSection title="Parts" items={parts} />
						<ItemSection title="Tools" items={tools} />
					</>
				)}
			</div>
		</>
	);
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="min-w-0">
			<dt className="text-sm text-muted-foreground">{label}</dt>
			<dd className="mt-0.5 text-base wrap-anywhere">{children}</dd>
		</div>
	);
}
