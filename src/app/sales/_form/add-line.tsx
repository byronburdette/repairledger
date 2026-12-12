import { useQuery } from "convex/react";
import { Plus } from "lucide-react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { formatCents } from "@convex/lib/money";
import {
	describeInventoryItem,
	ItemPicker,
	type PickerRow,
} from "@/components/item-picker";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import {
	NativeSelect,
	NativeSelectOption,
} from "@/components/ui/native-select";
import { formatDate } from "@/lib/dates";
import { deviceTypeLabels, lineTypeLabels, type LineType } from "@/lib/options";
import type { LineValues } from "./sale-schema";

type AddLineProps = {
	// Items already in the form. Scrap devices can be chosen again.
	chosenIds: string[];
	onAdd: (line: LineValues) => void;
	// Returns true if it moved the focus somewhere itself.
	onClosed: () => boolean;
};

export function AddLine({ chosenIds, onAdd, onClosed }: AddLineProps) {
	// A "controlled" dialog: this component decides when it's open, so it can
	// close it after an item is picked.
	const [isOpen, setIsOpen] = useState(false);
	const [lineType, setLineType] = useState<LineType>("repair");

	return (
		<Dialog open={isOpen} onOpenChange={setIsOpen}>
			<DialogTrigger asChild>
				<Button
					type="button"
					variant="outline"
					size="lg"
					className="self-start"
				>
					<Plus /> Add item
				</Button>
			</DialogTrigger>
			<DialogContent
				className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_auto_auto_minmax(0,1fr)] sm:max-w-lg"
				onCloseAutoFocus={(event) => {
					if (onClosed()) event.preventDefault();
				}}
			>
				<DialogHeader>
					<DialogTitle>Add an item</DialogTitle>
					<DialogDescription>
						Only items that haven&apos;t been sold are shown.
					</DialogDescription>
				</DialogHeader>
				<NativeSelect
					aria-label="What you're selling"
					className="w-full"
					value={lineType}
					onChange={(event) =>
						setLineType(event.target.value as LineType)
					}
				>
					{Object.entries(lineTypeLabels).map(([value, label]) => (
						<NativeSelectOption key={value} value={value}>
							{label}
						</NativeSelectOption>
					))}
				</NativeSelect>
				<LineChoice
					lineType={lineType}
					chosenIds={chosenIds}
					onPick={(line) => {
						onAdd(line);
						setIsOpen(false);
					}}
				/>
			</DialogContent>
		</Dialog>
	);
}

type LineChoiceProps = {
	lineType: LineType;
	chosenIds: string[];
	onPick: (line: LineValues) => void;
};

// Turns the chosen item into a line, keeping only what the form shows.
function line(
	lineType: LineType,
	itemId: string,
	row: PickerRow,
	latestPurchaseDate: string | undefined,
): LineValues {
	return {
		lineType,
		itemId,
		title: row.title,
		detail: row.detail,
		latestPurchaseDate,
		price: "",
		note: "",
	};
}

function LineChoice({ lineType, chosenIds, onPick }: LineChoiceProps) {
	const inventory = useQuery(api.inventory.listAvailable);
	const options = useQuery(api.sale.options);
	const isNew = (id: string) => !chosenIds.includes(id);

	switch (lineType) {
		case "repair": {
			const describe = (repair: Repair): PickerRow => ({
				key: repair.repairId,
				title: repair.title,
				detail: `${deviceTypeLabels[repair.deviceType]} · ${repair.partCount} ${repair.partCount === 1 ? "part" : "parts"} · cost ${formatCents(repair.cost)}`,
			});
			return (
				<ItemPicker
					key={lineType}
					items={options?.repairs.filter((row) =>
						isNew(row.repairId),
					)}
					describe={describe}
					pickLabel="Add"
					emptyText="No repairs to sell."
					isBusy={false}
					onPick={(repair) =>
						onPick(
							line(
								"repair",
								repair.repairId,
								describe(repair),
								repair.latestPurchaseDate,
							),
						)
					}
				/>
			);
		}
		case "scrap": {
			const describe = (device: ScrapDevice): PickerRow => ({
				key: device.deviceId,
				title: device.title,
				detail: `${deviceTypeLabels[device.deviceType]} · cost ${formatCents(device.cost)}${device.disposeDate ? ` · disposed ${formatDate(device.disposeDate)}` : ""}`,
			});
			return (
				<ItemPicker
					key={lineType}
					items={options?.scrapDevices}
					describe={describe}
					pickLabel="Add"
					emptyText="No scrap devices. Mark a device as scrap by editing its purchase."
					isBusy={false}
					onPick={(device) =>
						onPick(
							line(
								"scrap",
								device.deviceId,
								describe(device),
								device.latestPurchaseDate,
							),
						)
					}
				/>
			);
		}
		default:
			return (
				<ItemPicker
					key={lineType}
					items={inventory
						?.filter((item) => item.itemType === lineType)
						.filter((item) => isNew(item.itemId))}
					describe={describeInventoryItem}
					pickLabel="Add"
					emptyText={`No ${lineTypeLabels[lineType].toLowerCase()}s available.`}
					isBusy={false}
					onPick={(item) =>
						onPick(
							line(
								lineType,
								item.itemId,
								describeInventoryItem(item),
								item.purchase.purchaseDate,
							),
						)
					}
				/>
			);
	}
}

type Options = NonNullable<
	ReturnType<typeof useQuery<typeof api.sale.options>>
>;
type Repair = Options["repairs"][number];
type ScrapDevice = Options["scrapDevices"][number];
