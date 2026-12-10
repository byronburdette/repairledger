import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Sales" };

export default function SalesPage() {
	return (
		<>
			<PageHeader title="Sales" />
			<EmptyState>No sales yet.</EmptyState>
		</>
	);
}
