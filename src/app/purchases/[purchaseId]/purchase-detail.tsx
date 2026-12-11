"use client";

import { useQuery } from "convex/react";
import { ArrowLeft, ExternalLink, Pencil } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import { EmptyState } from "@/components/empty-state";
import { DevicePhotosButton } from "@/components/images/device-photos-button";
import { ImageGallery } from "@/components/images/image-gallery";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { deviceTypeLabels, marketLabels } from "@/lib/options";
import type { LoadedPurchase } from "../_form/purchase-schema";
import { DeletePurchase } from "./delete-purchase";
import { ItemSection } from "./item-section";
import { PurchaseNotFound } from "./purchase-not-found";

export function PurchaseDetail({ purchaseId }: { purchaseId: string }) {
	// undefined while loading, null when there's no such purchase.
	const result = useQuery(api.purchase.get, { purchaseId });

	// React pattern: "lifting state up". DeletePurchase sets this, but it lives
	// here because this component needs it too: the query returns null as soon
	// as the purchase is gone, just before the list opens.
	const [isDeleting, setIsDeleting] = useState(false);

	return (
		<>
			<Link
				href="/purchases"
				className="mb-2 inline-flex h-10 items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				<ArrowLeft aria-hidden className="size-4" /> Purchases
			</Link>
			{result === undefined || (result === null && isDeleting) ? (
				<p className="text-sm text-muted-foreground">
					{isDeleting ? "Deleting…" : "Loading…"}
				</p>
			) : result === null ? (
				<PurchaseNotFound />
			) : (
				<>
					<PurchaseView {...result} />
					<div className="mt-8 flex">
						<DeletePurchase
							purchase={result.purchase}
							isDeleting={isDeleting}
							setIsDeleting={setIsDeleting}
						/>
					</div>
				</>
			)}
		</>
	);
}

function PurchaseView({ purchase, devices, parts, tools }: LoadedPurchase) {
	return (
		<>
			<PageHeader
				title={purchase.title}
				actions={
					<Button asChild variant="outline" size="lg">
						<Link href={`/purchases/${purchase._id}/edit`}>
							<Pencil /> Edit
						</Link>
					</Button>
				}
			/>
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
								actions: (
									<DevicePhotosButton
										deviceId={device._id}
										title={device.title}
										photoCount={device.photoCount}
									/>
								),
							}))}
						/>
						<ItemSection title="Parts" items={parts} />
						<ItemSection title="Tools" items={tools} />
					</>
				)}

				<section aria-label="Receipts">
					<h2 className="mb-2 px-1 text-lg font-semibold">
						Receipts
					</h2>
					<Card>
						<CardContent>
							<ImageGallery
								owner={{ purchaseId: purchase._id }}
								label="receipt"
							/>
						</CardContent>
					</Card>
				</section>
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
