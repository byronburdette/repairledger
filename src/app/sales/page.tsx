import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { SaleList } from "./sale-list";

export const metadata: Metadata = { title: "Sales" };

export default function SalesPage() {
	return (
		<>
			<PageHeader
				title="Sales"
				actions={
					<Button asChild size="lg">
						<Link href="/sales/new">
							<Plus /> Add sale
						</Link>
					</Button>
				}
			/>
			<SaleList />
		</>
	);
}
