import { FileDown } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Dashboard } from "./_dashboard/dashboard";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
	return (
		<>
			<PageHeader
				title="Dashboard"
				actions={
					<Button asChild variant="outline" size="lg">
						<Link href="/export">
							<FileDown /> Yearly export
						</Link>
					</Button>
				}
			/>
			<Dashboard />
		</>
	);
}
