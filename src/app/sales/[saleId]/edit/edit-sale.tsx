"use client";

import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { PageHeader } from "@/components/page-header";
import { SaleForm } from "../../_form/sale-form";
import { saleValues, type LoadedSale } from "../../_form/sale-schema";
import { SaleNotFound } from "../sale-not-found";

export function EditSale({ saleId }: { saleId: string }) {
	const loaded = useQuery(api.sale.get, { saleId });

	if (loaded === undefined) {
		return <p className="text-sm text-muted-foreground">Loading…</p>;
	}
	if (loaded === null) return <SaleNotFound />;
	return (
		<>
			<PageHeader title="Edit sale" />
			<EditForm loaded={loaded} />
		</>
	);
}

// Like EditPurchase: a separate component so the form starts with the
// loaded values, and keeps them if the sale changes elsewhere.
function EditForm({ loaded }: { loaded: LoadedSale }) {
	const router = useRouter();
	const updateSale = useMutation(api.sale.update);
	const [initialValues] = useState(() => saleValues(loaded));
	const { _id: saleId } = loaded.sale;
	const detailHref = `/sales/${saleId}`;

	return (
		<SaleForm
			initialValues={initialValues}
			saveLabel="Save changes"
			cancelHref={detailHref}
			onSave={async ({ lines, ...sale }) => {
				// Saved lines keep their price and note; the rest are new.
				const kept = lines.flatMap(({ saleItemId, line }) =>
					saleItemId
						? [{ saleItemId, price: line.price, note: line.note }]
						: [],
				);
				const keptIds = new Set<string>(
					kept.map((line) => line.saleItemId),
				);
				await updateSale({
					...sale,
					saleId,
					kept,
					removedIds: loaded.lines
						.map((line) => line.saleItemId)
						.filter((id): id is Id<"saleItem"> => !keptIds.has(id)),
					lines: lines
						.filter(({ saleItemId }) => !saleItemId)
						.map(({ line }) => line),
				});
				toast.success("Saved sale");
				router.replace(detailHref);
			}}
		/>
	);
}
