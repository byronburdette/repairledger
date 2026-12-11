"use client";

import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import { PageHeader } from "@/components/page-header";
import { PurchaseForm } from "../../_form/purchase-form";
import {
	purchaseValues,
	type LoadedPurchase,
} from "../../_form/purchase-schema";
import { PurchaseNotFound } from "../purchase-not-found";

export function EditPurchase({ purchaseId }: { purchaseId: string }) {
	const loaded = useQuery(api.purchase.get, { purchaseId });

	if (loaded === undefined) {
		return <p className="text-sm text-muted-foreground">Loading…</p>;
	}
	if (loaded === null) return <PurchaseNotFound />;
	return (
		<>
			<PageHeader title="Edit purchase" />
			<EditForm loaded={loaded} />
		</>
	);
}

// A separate component, so it only appears once the purchase has loaded and
// the form can start with its values.
function EditForm({ loaded }: { loaded: LoadedPurchase }) {
	const router = useRouter();
	const updatePurchase = useMutation(api.purchase.update);

	// React pattern: state keeps its first value when the component renders
	// again. Convex sends a new `loaded` if the purchase changes elsewhere,
	// and that shouldn't replace what's being typed.
	const [initialValues] = useState(() => purchaseValues(loaded));
	const { _id: purchaseId } = loaded.purchase;
	const detailHref = `/purchases/${purchaseId}`;

	return (
		<PurchaseForm
			initialValues={initialValues}
			saveLabel="Save changes"
			cancelHref={detailHref}
			onSave={async (purchase) => {
				const kept = new Set<string>(
					purchase.items.map((item) => item.itemId),
				);
				await updatePurchase({
					...purchase,
					purchaseId,
					removedIds: initialValues.items
						.map((item) => item.itemId as ItemId)
						.filter((id) => !kept.has(id)),
				});
				toast.success(`Saved "${purchase.title}"`);
				// replace() instead of push(), so Back doesn't reopen the form.
				router.replace(detailHref);
			}}
		/>
	);
}

type ItemId = LoadedPurchase["devices" | "parts" | "tools"][number]["_id"];
