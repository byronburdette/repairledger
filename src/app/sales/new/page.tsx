import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { NewSale } from "./new-sale";

export const metadata: Metadata = { title: "Add sale" };

export default function NewSalePage() {
	return (
		<div className="mx-auto max-w-3xl">
			<PageHeader title="Add sale" />
			<NewSale />
		</div>
	);
}
