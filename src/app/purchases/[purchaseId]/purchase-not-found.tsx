import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export function PurchaseNotFound() {
	return (
		<>
			<PageHeader title="Purchase not found" />
			<EmptyState>
				This purchase doesn&apos;t exist. It may have been deleted.
			</EmptyState>
		</>
	);
}
