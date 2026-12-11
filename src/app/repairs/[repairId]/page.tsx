import type { Metadata } from "next";
import { RepairDetail } from "./repair-detail";

export const metadata: Metadata = { title: "Repair" };

export default async function RepairPage({
	params,
}: PageProps<"/repairs/[repairId]">) {
	const { repairId } = await params;
	return (
		<div className="mx-auto max-w-3xl">
			<RepairDetail repairId={repairId} />
		</div>
	);
}
