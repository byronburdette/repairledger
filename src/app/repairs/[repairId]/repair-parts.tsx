import { useMutation, useQuery } from "convex/react";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { formatCents } from "@convex/lib/money";
import { EmptyState } from "@/components/empty-state";
import { describeInventoryItem, ItemPicker } from "@/components/item-picker";
import { TextLink } from "@/components/text-link";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
import type { LoadedRepair } from "./repair-detail";

type RepairPartsProps = {
	repairId: Id<"repair">;
	parts: LoadedRepair["parts"];
	// Removing a part from a sold repair asks first.
	isSold: boolean;
};

type Part = LoadedRepair["parts"][number];

export function RepairParts({ repairId, parts, isSold }: RepairPartsProps) {
	const removePart = useMutation(api.repair.removePart);

	async function remove(part: Part) {
		try {
			await removePart({ repairPartId: part.repairPartId });
			toast.success(`"${part.title}" is available again`);
		} catch (error) {
			toast.error(errorMessage(error));
		}
	}

	return (
		<section aria-label="Parts used">
			<div className="mb-2 flex items-center justify-between gap-4 px-1">
				<h2 className="text-lg font-semibold">
					Parts used{" "}
					<span className="font-normal text-muted-foreground">
						{parts.length}
					</span>
				</h2>
				<Dialog>
					<DialogTrigger asChild>
						<Button variant="outline" size="lg">
							<Plus /> Add part
						</Button>
					</DialogTrigger>
					<DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_auto_minmax(0,1fr)] sm:max-w-lg">
						<DialogHeader>
							<DialogTitle>Add parts</DialogTitle>
							<DialogDescription>
								Choose from your available parts. You can add
								more than one.
							</DialogDescription>
						</DialogHeader>
						<PartChoice repairId={repairId} />
					</DialogContent>
				</Dialog>
			</div>
			{parts.length === 0 ? (
				<EmptyState>No parts used yet.</EmptyState>
			) : (
				<ul className="divide-y rounded-xl border bg-card">
					{parts.map((part) => (
						<li
							key={part.repairPartId}
							className="flex items-center justify-between gap-3 px-4 py-3"
						>
							<div className="min-w-0 flex-1 wrap-anywhere">
								<p className="font-medium">{part.title}</p>
								<p className="text-sm text-muted-foreground">
									<TextLink
										href={`/purchases/${part.purchase._id}`}
									>
										{part.purchase.title}
									</TextLink>
								</p>
							</div>
							<p className="shrink-0 tabular-nums">
								{formatCents(part.cost)}
							</p>
							{isSold ? (
								<ConfirmRemove
									part={part}
									onConfirm={() => remove(part)}
								/>
							) : (
								<RemoveButton
									partTitle={part.title}
									onClick={() => remove(part)}
								/>
							)}
						</li>
					))}
				</ul>
			)}
		</section>
	);
}

function RemoveButton({
	partTitle,
	...props
}: { partTitle: string } & React.ComponentProps<typeof Button>) {
	return (
		<Button
			variant="ghost"
			size="icon-lg"
			aria-label={`Remove ${partTitle}`}
			{...props}
		>
			<X />
		</Button>
	);
}

function ConfirmRemove({
	part,
	onConfirm,
}: {
	part: Part;
	onConfirm: () => void;
}) {
	return (
		<AlertDialog>
			{/* asChild: the trigger uses RemoveButton's <button> instead of
			    adding its own around it. */}
			<AlertDialogTrigger asChild>
				<RemoveButton partTitle={part.title} />
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>
						Remove &ldquo;{part.title}&rdquo;?
					</AlertDialogTitle>
					<AlertDialogDescription>
						This repair has been sold. The part goes back to your
						available inventory, and the sale&apos;s profit goes up
						by {formatCents(part.cost)}.
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>Cancel</AlertDialogCancel>
					<AlertDialogAction onClick={onConfirm}>
						Remove part
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

// The list shrinks by itself as parts are added, because they stop being
// available and Convex sends the updated list.
function PartChoice({ repairId }: { repairId: Id<"repair"> }) {
	const items = useQuery(api.inventory.listAvailable);
	const addPart = useMutation(api.repair.addPart);
	const [isBusy, setIsBusy] = useState(false);

	async function add(partId: Id<"part">, title: string) {
		setIsBusy(true);
		try {
			await addPart({ repairId, partId });
			toast.success(`Added "${title}"`);
		} catch (error) {
			toast.error(errorMessage(error));
		}
		setIsBusy(false);
	}

	return (
		<ItemPicker
			items={items?.filter((item) => item.itemType === "part")}
			describe={describeInventoryItem}
			pickLabel="Add"
			emptyText="No parts available. Add them with a purchase."
			isBusy={isBusy}
			onPick={(part) => add(part.itemId, part.title)}
		/>
	);
}
