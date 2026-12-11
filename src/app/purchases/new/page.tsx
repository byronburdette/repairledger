import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { NewPurchase } from "./new-purchase";

export const metadata: Metadata = { title: "Add purchase" };

export default function NewPurchasePage() {
	return (
		<div className="mx-auto max-w-3xl">
			<PageHeader title="Add purchase" />
			<NewPurchase />
		</div>
	);
}
