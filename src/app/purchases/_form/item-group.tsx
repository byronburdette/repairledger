import { X } from "lucide-react";
import { Controller, useWatch } from "react-hook-form";
import { formatCents, parseDollars, splitEvenly } from "@convex/lib/money";
import { maxUnits } from "@convex/lib/validate";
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
import { ApplyRemaining } from "./apply-remaining";
import type { GroupValues, PurchaseFormReturn } from "./purchase-schema";

type ItemGroupProps = {
	form: PurchaseFormReturn;
	index: number;
	// Its number in the list, counting any saved items above it.
	number: number;
	// Offers to put the remaining amount on this item.
	canApply: boolean;
	// Left out for the only group, which can't be removed.
	onRemove?: () => void;
};

export function ItemGroup({
	form,
	index,
	number,
	canApply,
	onRemove,
}: ItemGroupProps) {
	const { control, register, formState } = form;
	// Re-renders only this group when one of its values changes.
	const group = useWatch({ control, name: `groups.${index}` });
	const errors = formState.errors.groups?.[index];
	const id = (field: string) => `groups-${index}-${field}`;

	return (
		<Card role="group" aria-label={`Item ${number}`}>
			<CardContent className="grid grid-cols-2 gap-5 sm:grid-cols-4">
				<div className="col-span-full -mb-2 flex min-h-8 items-center justify-between">
					<h3 className="text-sm font-medium text-muted-foreground">
						Item {number}
					</h3>
					<div className="flex items-center gap-1">
						{canApply && (
							<ApplyRemaining
								form={form}
								name={`groups.${index}.cost`}
							/>
						)}
						{onRemove && (
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label={`Remove item ${number}`}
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
					className="col-span-full"
				>
					<Input
						id={id("title")}
						autoComplete="off"
						aria-invalid={Boolean(errors?.title)}
						{...register(`groups.${index}.title`)}
					/>
				</FormField>

				<FormField id={id("itemType")} label="Type">
					<NativeSelect
						id={id("itemType")}
						{...register(`groups.${index}.itemType`)}
					>
						<NativeSelectOption value="device">
							Device
						</NativeSelectOption>
						<NativeSelectOption value="part">
							Part
						</NativeSelectOption>
						<NativeSelectOption value="tool">
							Tool
						</NativeSelectOption>
					</NativeSelect>
				</FormField>
				{group.itemType === "device" && (
					<FormField id={id("deviceType")} label="Device type">
						<NativeSelect
							id={id("deviceType")}
							{...register(`groups.${index}.deviceType`)}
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
					id={id("quantity")}
					label="Quantity"
					error={errors?.quantity?.message}
					className="col-start-1 sm:col-start-auto"
				>
					<Input
						id={id("quantity")}
						inputMode="numeric"
						autoComplete="off"
						aria-invalid={Boolean(errors?.quantity)}
						{...register(`groups.${index}.quantity`)}
					/>
				</FormField>
				<FormField
					id={id("cost")}
					label="Cost for all"
					hint={perUnitHint(group)}
					error={errors?.cost?.message}
				>
					<Input
						id={id("cost")}
						inputMode="decimal"
						autoComplete="off"
						placeholder="0.00"
						aria-invalid={Boolean(errors?.cost)}
						{...register(`groups.${index}.cost`)}
					/>
				</FormField>

				{group.itemType !== "part" && (
					<FormField
						id={id("note")}
						label="Note (optional)"
						className="col-span-full"
					>
						<Input
							id={id("note")}
							autoComplete="off"
							{...register(`groups.${index}.note`)}
						/>
					</FormField>
				)}
				{group.itemType === "device" && (
					<Field orientation="horizontal" className="col-span-full">
						<Controller
							control={control}
							name={`groups.${index}.isScrap`}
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

// Shows how the cost will be split, such as "$3.33–$3.34 each".
function perUnitHint({ cost, quantity }: GroupValues): string | undefined {
	const cents = parseDollars(cost);
	const count = Number(quantity);
	if (cents === null || !Number.isInteger(count)) return undefined;
	if (count < 2 || count > maxUnits) return undefined;

	const shares = splitEvenly(cents, count);
	const [most, least] = [shares[0], shares[count - 1]];
	return most === least
		? `${formatCents(most)} each`
		: `${formatCents(least)}–${formatCents(most)} each`;
}
