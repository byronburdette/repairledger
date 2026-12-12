"use client";

import { useMutation, useQuery } from "convex/react";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { describeInventoryItem, ItemPicker } from "@/components/item-picker";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { errorMessage } from "@/lib/errors";

export function StartRepair() {
	return (
		<Dialog>
			<DialogTrigger asChild>
				<Button size="lg">
					<Plus /> Start repair
				</Button>
			</DialogTrigger>
			<DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_auto_minmax(0,1fr)] sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>Start a repair</DialogTitle>
					<DialogDescription>
						Choose an available device. Scrap devices aren&apos;t
						shown.
					</DialogDescription>
				</DialogHeader>
				<DeviceChoice />
			</DialogContent>
		</Dialog>
	);
}

// Only created while the dialog is open, so the query only runs then.
function DeviceChoice() {
	const router = useRouter();
	const items = useQuery(api.inventory.listAvailable);
	const createRepair = useMutation(api.repair.create);
	const [isBusy, setIsBusy] = useState(false);

	async function start(deviceId: Id<"device">) {
		setIsBusy(true);
		try {
			const repairId = await createRepair({ deviceId });
			router.push(`/repairs/${repairId}`);
		} catch (error) {
			toast.error(errorMessage(error));
			setIsBusy(false);
		}
	}

	return (
		<ItemPicker
			items={items
				?.filter((item) => item.itemType === "device")
				.filter((item) => !item.isScrap)}
			describe={describeInventoryItem}
			pickLabel="Repair"
			emptyText="No devices available to repair."
			isBusy={isBusy}
			onPick={(device) => start(device.itemId)}
		/>
	);
}
