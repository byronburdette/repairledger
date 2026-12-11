import type { Metadata } from "next";
import { PurchaseDetail } from "./purchase-detail";

export const metadata: Metadata = { title: "Purchase" };

// The [purchaseId] folder name makes this page match any /purchases/... URL
// that has no page of its own, so /purchases/new still opens the form.
// PageProps is a type Next.js generates for each route.
export default async function PurchasePage({
	params,
}: PageProps<"/purchases/[purchaseId]">) {
	const { purchaseId } = await params;
	return (
		<div className="mx-auto max-w-3xl">
			<PurchaseDetail purchaseId={purchaseId} />
		</div>
	);
}
