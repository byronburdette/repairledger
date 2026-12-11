import Link from "next/link";
import { formatCents } from "@convex/lib/money";
import { DevicePhotosButton } from "@/components/images/device-photos-button";
import { formatDate } from "@/lib/dates";
import { deviceTypeLabels, itemTypeLabels } from "@/lib/options";
import { DisposeButton, UndoDisposeButton } from "./dispose-buttons";
import type { InventoryItem } from "./filter-items";

export function InventoryRow({ item }: { item: InventoryItem }) {
	const details = [
		item.itemType === "device"
			? deviceTypeLabels[item.deviceType]
			: itemTypeLabels[item.itemType],
		item.itemType === "device" && item.isScrap && "Scrap",
		item.disposeDate && `Disposed ${formatDate(item.disposeDate)}`,
	].filter(Boolean);

	return (
		<li className="flex items-center justify-between gap-4 px-4 py-3">
			<div className="min-w-0 wrap-anywhere">
				<p className="font-medium">{item.title}</p>
				<p className="text-sm text-muted-foreground">
					{details.join(" · ")}
				</p>
				{item.itemType !== "part" && item.note && (
					<p className="mt-1 text-sm">{item.note}</p>
				)}
				<p className="mt-1 text-sm text-muted-foreground">
					<Link
						href={`/purchases/${item.purchase._id}`}
						className="rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
					>
						{item.purchase.title}
					</Link>
					{" · "}
					{formatDate(item.purchase.purchaseDate)}
				</p>
				{item.itemType === "device" && (
					<div className="mt-2">
						<DevicePhotosButton
							deviceId={item.itemId}
							title={item.title}
							photoCount={item.photoCount}
						/>
					</div>
				)}
			</div>
			<div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-4">
				<p className="font-medium tabular-nums">
					{formatCents(item.cost)}
				</p>
				{item.disposeDate ? (
					<UndoDisposeButton item={item} />
				) : (
					<DisposeButton item={item} />
				)}
			</div>
		</li>
	);
}
