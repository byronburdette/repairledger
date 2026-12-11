"use client";

import { useMutation, useQuery } from "convex/react";
import { ExternalLink, Pencil } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import { BackLink } from "@/components/back-link";
import { DeleteButton } from "@/components/delete-button";
import { EmptyState } from "@/components/empty-state";
import { Fact } from "@/components/fact";
import { DevicePhotosButton } from "@/components/images/device-photos-button";
import { ImageGallery } from "@/components/images/image-gallery";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { deviceTypeLabels, marketLabels } from "@/lib/options";
import type { LoadedPurchase } from "../_form/purchase-schema";
import { ItemSection } from "./item-section";
import { PurchaseNotFound } from "./purchase-not-found";

export function PurchaseDetail({ purchaseId }: { purchaseId: string }) {
	// undefined while loading, null when there's no such purchase.
	const result = useQuery(api.purchase.get, { purchaseId });
	const deletePurchase = useMutation(api.purchase.remove);

	// React pattern: "lifting state up". DeleteButton sets this, but it lives
	// here because this component needs it too: the query returns null as soon
	// as the purchase is gone, just before the list opens.
	const [isDeleting, setIsDeleting] = useState(false);

	return (
		<>
			<BackLink href="/purchases">Purchases</BackLink>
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
						<DeleteButton
							label="purchase"
							title={result.purchase.title}
							description={`This permanently deletes "${result.purchase.title}"${result.purchase.isConsumable ? "" : " and all its items"}.`}
							listHref="/purchases"
							isDeleting={isDeleting}
							setIsDeleting={setIsDeleting}
							onDelete={() =>
								deletePurchase({
									purchaseId: result.purchase._id,
								})
							}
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
