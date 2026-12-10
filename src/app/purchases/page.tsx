import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { PurchaseList } from "./purchase-list";

export const metadata: Metadata = { title: "Purchases" };

export default function PurchasesPage() {
	return (
		<>
			<PageHeader
				title="Purchases"
				actions={
					<Button asChild size="lg">
						<Link href="/purchases/new">
							<Plus /> Add purchase
						</Link>
					</Button>
				}
			/>
			<PurchaseList />
		</>
	);
}
