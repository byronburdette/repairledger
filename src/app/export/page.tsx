import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { YearlyExport } from "./yearly-export";

export const metadata: Metadata = { title: "Yearly export" };

export default function ExportPage() {
	return (
		<div className="mx-auto max-w-3xl">
			<BackLink href="/">Dashboard</BackLink>
			<PageHeader title="Yearly export" />
			<YearlyExport />
		</div>
	);
}
