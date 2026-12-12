import type { ReactNode } from "react";
import { formatCents } from "@convex/lib/money";
import { TextLink } from "@/components/text-link";
import { formatDate } from "@/lib/dates";

// The fields a device, part and tool share, plus the ones only some have.
// Listing just what's shown lets one component display all three.
type Item = {
	_id: string;
	title: string;
	cost: number;
	isAvailable: boolean;
	disposeDate?: string;
	repairId?: string; // the repair it's in
	sale?: { _id: string; saleDate?: string }; // the sale it's in, if sold as is
	label?: string;
	isScrap?: boolean;
	note?: string;
	// Extra controls, such as a device's photos button.
	actions?: ReactNode;
};

export function ItemSection({
	title,
	items,
}: {
	title: string;
	items: Item[];
}) {
	// React pattern: returning null shows nothing.
	if (items.length === 0) return null;

	const total = items.reduce((sum, item) => sum + item.cost, 0);
	return (
		<section aria-label={title}>
			<div className="mb-2 flex items-baseline justify-between gap-4 px-1">
				<h2 className="text-lg font-semibold">
					{title}{" "}
					<span className="font-normal text-muted-foreground">
						{items.length}
					</span>
				</h2>
				<p className="text-sm text-muted-foreground tabular-nums">
					{formatCents(total)}
				</p>
			</div>
			<ul className="divide-y rounded-xl border bg-card">
				{items.map((item) => (
					<ItemRow key={item._id} item={item} />
				))}
			</ul>
		</section>
	);
}

function ItemRow({ item }: { item: Item }) {
	const details = [item.label, item.isScrap && "Scrap"].filter(Boolean);

	return (
		<li className="flex items-start justify-between gap-4 px-4 py-3">
			<div className="min-w-0 wrap-anywhere">
				<p className="font-medium">{item.title}</p>
				<p className="text-sm text-muted-foreground">
					{details.map((detail) => `${detail} · `)}
					<ItemState item={item} />
				</p>
				{item.note && <p className="mt-1 text-sm">{item.note}</p>}
				{item.actions && <div className="mt-2">{item.actions}</div>}
			</div>
			<p className="shrink-0 tabular-nums">{formatCents(item.cost)}</p>
		</li>
	);
}

function ItemState({ item }: { item: Item }) {
	if (item.disposeDate) return `Disposed ${formatDate(item.disposeDate)}`;
	if (item.repairId) {
		return (
			<TextLink href={`/repairs/${item.repairId}`}>In a repair</TextLink>
		);
	}
	if (item.sale) {
		return (
			<TextLink href={`/sales/${item.sale._id}`}>
				{item.sale.saleDate
					? `Sold ${formatDate(item.sale.saleDate)}`
					: "Listed"}
			</TextLink>
		);
	}
	return item.isAvailable ? "Available" : "Not available";
}
