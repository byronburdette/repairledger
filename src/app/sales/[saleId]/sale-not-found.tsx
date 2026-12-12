import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export function SaleNotFound() {
	return (
		<>
			<PageHeader title="Sale not found" />
			<EmptyState>
				This sale doesn&apos;t exist. It may have been deleted.
			</EmptyState>
		</>
	);
}
