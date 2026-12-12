"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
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
import { TextLink } from "@/components/text-link";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { deviceTypeLabels } from "@/lib/options";
import { RepairNote } from "./repair-note";
import { RepairParts } from "./repair-parts";

export type LoadedRepair = NonNullable<
	FunctionReturnType<typeof api.repair.get>
>;

export function RepairDetail({ repairId }: { repairId: string }) {
	const result = useQuery(api.repair.get, { repairId });
	const deleteRepair = useMutation(api.repair.remove);
	const [isDeleting, setIsDeleting] = useState(false);

	return (
		<>
			<BackLink href="/repairs">Repairs</BackLink>
			{result === undefined || (result === null && isDeleting) ? (
				<p className="text-sm text-muted-foreground">
					{isDeleting ? "Deleting…" : "Loading…"}
				</p>
			) : result === null ? (
				<>
					<PageHeader title="Repair not found" />
					<EmptyState>
						This repair doesn&apos;t exist. It may have been
						deleted.
					</EmptyState>
				</>
			) : (
				<>
					<RepairView {...result} />
					<div className="mt-8 flex">
						<DeleteButton
							label="repair"
							title={result.device.title}
							description="Its device and parts go back to being available."
							listHref="/repairs"
							isDeleting={isDeleting}
							setIsDeleting={setIsDeleting}
							onDelete={() =>
								deleteRepair({ repairId: result.repair._id })
							}
						/>
					</div>
				</>
			)}
		</>
	);
}

function RepairView(loaded: LoadedRepair) {
	const { repair, device, devicePurchase, parts, cost, sale } = loaded;
	const saleLink = sale && (
		<TextLink href={`/sales/${sale._id}`}>
			{sale.saleDate ? `Sold ${formatDate(sale.saleDate)}` : "Listed"}
		</TextLink>
	);
	return (
		<>
			<PageHeader title={device.title} />
			<div className="flex flex-col gap-6">
				{sale?.saleDate && (
					<p className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm">
						This repair has been sold. Adding or removing parts
						changes its cost, and so the profit on{" "}
						<TextLink href={`/sales/${sale._id}`}>
							its sale
						</TextLink>
						.
					</p>
				)}
				<Card>
					<CardContent>
						<dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
							<Fact label="Status">{saleLink ?? "Pending"}</Fact>
							<Fact label="Cost so far">
								<span className="font-medium tabular-nums">
									{formatCents(cost)}
								</span>
							</Fact>
							<Fact label="Device cost">
								<span className="tabular-nums">
									{formatCents(device.cost)}
								</span>
							</Fact>
							<Fact label="Device type">
								{deviceTypeLabels[device.type]}
							</Fact>
							<Fact label="Bought in">
								<TextLink
									href={`/purchases/${devicePurchase._id}`}
								>
									{devicePurchase.title}
								</TextLink>
							</Fact>
							{device.note && (
								<Fact label="Device note">{device.note}</Fact>
							)}
							<Fact label="Device photos">
								<DevicePhotosButton
									deviceId={device._id}
									title={device.title}
									photoCount={loaded.devicePhotoCount}
								/>
							</Fact>
						</dl>
					</CardContent>
				</Card>

				<RepairParts
					repairId={repair._id}
					parts={parts}
					isSold={Boolean(sale?.saleDate)}
				/>
				<RepairNote repairId={repair._id} savedNote={repair.note} />

				<section aria-label="Repair photos">
					<h2 className="mb-2 px-1 text-lg font-semibold">
						Repair photos
					</h2>
					<Card>
						<CardContent>
							<ImageGallery
								owner={{ repairId: repair._id }}
								label="photo"
							/>
						</CardContent>
					</Card>
				</section>
			</div>
		</>
	);
}
