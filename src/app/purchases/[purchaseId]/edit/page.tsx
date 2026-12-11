import type { Metadata } from "next";
import { EditPurchase } from "./edit-purchase";

export const metadata: Metadata = { title: "Edit purchase" };

export default async function EditPurchasePage({
	params,
}: PageProps<"/purchases/[purchaseId]/edit">) {
	const { purchaseId } = await params;
	return (
		<div className="mx-auto max-w-3xl">
			<EditPurchase purchaseId={purchaseId} />
		</div>
	);
}
