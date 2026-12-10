import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Repairs" };

export default function RepairsPage() {
	return (
		<>
			<PageHeader title="Repairs" />
			<EmptyState>No repairs yet.</EmptyState>
		</>
	);
}
