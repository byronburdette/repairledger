import { Input } from "@/components/ui/input";
import {
	NativeSelect,
	NativeSelectOption,
} from "@/components/ui/native-select";
import { deviceTypeLabels } from "@/lib/options";
import type { Status } from "./inventory";
import type { Filters } from "@/lib/filter-items";

type InventoryFiltersProps = {
	filters: Filters;
	onChange: (filters: Filters) => void;
	status: Status;
	onStatusChange: (status: Status) => void;
};

// React pattern: a "controlled" input shows a value from state, and its
// onChange updates that state. These components don't keep any state of their
// own: the parent does, because it also needs the filters for the list.
export function InventoryFilters({
	filters,
	onChange,
	status,
	onStatusChange,
}: InventoryFiltersProps) {
	// Makes a new object instead of changing the old one, which is how React
	// knows that something changed.
	const set = (changes: Partial<Filters>) =>
		onChange({ ...filters, ...changes });

	return (
		<div className="grid grid-cols-2 gap-2 lg:flex">
			<Input
				type="search"
				aria-label="Search"
				placeholder="Search title, note or purchase"
				className="col-span-full lg:max-w-72"
				value={filters.search}
				onChange={(event) => set({ search: event.target.value })}
			/>
			<NativeSelect
				aria-label="Status"
				className="w-full lg:w-auto"
				value={status}
				onChange={(event) =>
					onStatusChange(event.target.value as Status)
				}
			>
				<NativeSelectOption value="available">
					Available
				</NativeSelectOption>
				<NativeSelectOption value="inRepair">
					In a repair
				</NativeSelectOption>
				<NativeSelectOption value="listed">Listed</NativeSelectOption>
				<NativeSelectOption value="disposed">
					Disposed
				</NativeSelectOption>
			</NativeSelect>
			<NativeSelect
				aria-label="Type"
				className="w-full lg:w-auto"
				value={filters.itemType}
				onChange={(event) =>
					set({ itemType: event.target.value as Filters["itemType"] })
				}
			>
				<NativeSelectOption value="all">All types</NativeSelectOption>
				<NativeSelectOption value="device">Devices</NativeSelectOption>
				<NativeSelectOption value="part">Parts</NativeSelectOption>
				<NativeSelectOption value="tool">Tools</NativeSelectOption>
			</NativeSelect>
			{filters.itemType === "device" && (
				<>
					<NativeSelect
						aria-label="Device type"
						className="w-full lg:w-auto"
						value={filters.deviceType}
						onChange={(event) =>
							set({
								deviceType: event.target
									.value as Filters["deviceType"],
							})
						}
					>
						<NativeSelectOption value="all">
							All devices
						</NativeSelectOption>
						{Object.entries(deviceTypeLabels).map(
							([value, label]) => (
								<NativeSelectOption key={value} value={value}>
									{label}
								</NativeSelectOption>
							),
						)}
					</NativeSelect>
					<NativeSelect
						aria-label="Scrap"
						className="w-full lg:w-auto"
						value={filters.condition}
						onChange={(event) =>
							set({
								condition: event.target
									.value as Filters["condition"],
							})
						}
					>
						<NativeSelectOption value="all">
							Scrap or not
						</NativeSelectOption>
						<NativeSelectOption value="scrap">
							Scrap only
						</NativeSelectOption>
						<NativeSelectOption value="notScrap">
							Not scrap
						</NativeSelectOption>
					</NativeSelect>
				</>
			)}
		</div>
	);
}
