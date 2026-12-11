import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { RepairList } from "./repair-list";
import { StartRepair } from "./start-repair";

export const metadata: Metadata = { title: "Repairs" };

export default function RepairsPage() {
	return (
		<>
			<PageHeader title="Repairs" actions={<StartRepair />} />
			<RepairList />
		</>
	);
}
