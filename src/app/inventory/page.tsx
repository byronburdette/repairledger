import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Inventory" };

export default function InventoryPage() {
	return (
		<>
			<PageHeader title="Inventory" />
			<EmptyState>No items in inventory yet.</EmptyState>
		</>
	);
}
