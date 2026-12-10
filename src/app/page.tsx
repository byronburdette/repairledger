import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
	return (
		<>
			<PageHeader title="Dashboard" />
			<EmptyState>Totals and profit will appear here.</EmptyState>
		</>
	);
}
