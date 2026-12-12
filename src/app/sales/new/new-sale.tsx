"use client";

import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import { SaleForm } from "../_form/sale-form";
import { emptySale } from "../_form/sale-schema";

export function NewSale() {
	const router = useRouter();
	const createSale = useMutation(api.sale.create);

	return (
		<SaleForm
			initialValues={emptySale}
			saveLabel="Save sale"
			cancelHref="/sales"
			onSave={async (sale) => {
				await createSale({
					...sale,
					lines: sale.lines.map(({ line }) => line),
				});
				toast.success(sale.saleDate ? "Saved sale" : "Saved listing");
				router.push("/sales");
			}}
		/>
	);
}
