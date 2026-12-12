import type { Metadata } from "next";
import { SaleDetail } from "./sale-detail";

export const metadata: Metadata = { title: "Sale" };

export default async function SalePage({
	params,
}: PageProps<"/sales/[saleId]">) {
	const { saleId } = await params;
	return (
		<div className="mx-auto max-w-3xl">
			<SaleDetail saleId={saleId} />
		</div>
	);
}
