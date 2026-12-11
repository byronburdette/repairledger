"use client";

import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import { PurchaseForm } from "../_form/purchase-form";
import { emptyPurchase } from "../_form/purchase-schema";

export function NewPurchase() {
	const router = useRouter();
	const createPurchase = useMutation(api.purchase.create);

	return (
		<PurchaseForm
			initialValues={emptyPurchase}
			saveLabel="Save purchase"
			cancelHref="/purchases"
			// A new purchase has no saved items, so leave that list out.
			// eslint-disable-next-line @typescript-eslint/no-unused-vars
			onSave={async ({ items: _, ...purchase }) => {
				await createPurchase(purchase);
				toast.success(`Saved "${purchase.title}"`);
				router.push("/purchases");
			}}
		/>
	);
}
