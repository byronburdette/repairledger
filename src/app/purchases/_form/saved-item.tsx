import { X } from "lucide-react";
import { Controller } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
	NativeSelect,
	NativeSelectOption,
} from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { deviceTypeLabels } from "@/lib/options";
import { cn } from "@/lib/utils";
import { ApplyRemaining } from "./apply-remaining";
import type { ItemValues, PurchaseFormReturn } from "./purchase-schema";

type SavedItemProps = {
	form: PurchaseFormReturn;
	index: number;
	itemType: ItemValues["itemType"];
	// Left out for the only item, which can't be removed.
	onRemove?: () => void;
};

const typeLabels = { device: "Device", part: "Part", tool: "Tool" };

// The inputs for one item that's already in the database. Unlike ItemGroup, it
// always stands for a single unit.
export function SavedItem({ form, index, itemType, onRemove }: SavedItemProps) {
	const { control, register, formState } = form;
	const errors = formState.errors.items?.[index];
	const id = (field: string) => `items-${index}-${field}`;

	return (
		<Card role="group" aria-label={`Item ${index + 1}`}>
			<CardContent className="grid grid-cols-2 gap-5 sm:grid-cols-4">
				<div className="col-span-full -mb-2 flex min-h-8 items-center justify-between">
					<h3 className="text-sm font-medium text-muted-foreground">
						Item {index + 1} · {typeLabels[itemType]}
					</h3>
					<div className="flex items-center gap-1">
						<ApplyRemaining
							form={form}
							name={`items.${index}.cost`}
						/>
						{onRemove && (
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label={`Remove item ${index + 1}`}
								onClick={onRemove}
							>
								<X />
							</Button>
						)}
					</div>
				</div>

				<FormField
					id={id("title")}
					label="Title"
					error={errors?.title?.message}
					className={cn(
						"col-span-full",
						itemType === "device"
							? "sm:col-span-2"
							: "sm:col-span-3",
					)}
				>
					<Input
						id={id("title")}
						autoComplete="off"
						aria-invalid={Boolean(errors?.title)}
						{...register(`items.${index}.title`)}
					/>
				</FormField>
				{itemType === "device" && (
					<FormField id={id("deviceType")} label="Device type">
						<NativeSelect
							id={id("deviceType")}
							{...register(`items.${index}.deviceType`)}
						>
							{Object.entries(deviceTypeLabels).map(
								([value, label]) => (
									<NativeSelectOption
										key={value}
										value={value}
									>
										{label}
									</NativeSelectOption>
								),
							)}
						</NativeSelect>
					</FormField>
				)}
				<FormField
					id={id("cost")}
					label="Cost"
					error={errors?.cost?.message}
				>
					<Input
						id={id("cost")}
						inputMode="decimal"
						autoComplete="off"
						placeholder="0.00"
						aria-invalid={Boolean(errors?.cost)}
						{...register(`items.${index}.cost`)}
					/>
				</FormField>

				{itemType !== "part" && (
					<FormField
						id={id("note")}
						label="Note (optional)"
						className="col-span-full"
					>
						<Input
							id={id("note")}
							autoComplete="off"
							{...register(`items.${index}.note`)}
						/>
					</FormField>
				)}
				{itemType === "device" && (
					<Field orientation="horizontal" className="col-span-full">
						<Controller
							control={control}
							name={`items.${index}.isScrap`}
							render={({ field }) => (
								<Switch
									id={id("isScrap")}
									checked={field.value}
									onCheckedChange={field.onChange}
								/>
							)}
						/>
						<FieldLabel htmlFor={id("isScrap")}>
							Scrap, for selling its parts
						</FieldLabel>
					</Field>
				)}
			</CardContent>
		</Card>
	);
}
