import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Purchases" };

export default function PurchasesPage() {
	return (
		<>
			<PageHeader title="Purchases" />
			<EmptyState>No purchases yet.</EmptyState>
		</>
	);
}
