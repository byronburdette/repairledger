import type { Metadata } from "next";
import { EditSale } from "./edit-sale";

export const metadata: Metadata = { title: "Edit sale" };

export default async function EditSalePage({
	params,
}: PageProps<"/sales/[saleId]/edit">) {
	const { saleId } = await params;
	return (
		<div className="mx-auto max-w-3xl">
			<EditSale saleId={saleId} />
		</div>
	);
}
