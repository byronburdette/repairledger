"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import {
	Controller,
	useFieldArray,
	useForm,
	useWatch,
	type Resolver,
} from "react-hook-form";
import { toast } from "sonner";
import { parseDollars } from "@convex/lib/money";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
	NativeSelect,
	NativeSelectOption,
} from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { today } from "@/lib/dates";
import { errorMessage } from "@/lib/errors";
import { marketLabels } from "@/lib/options";
import { ItemGroup } from "./item-group";
import { emptyGroup, purchaseSchema } from "./purchase-schema";
import type { PurchaseOutput, PurchaseValues } from "./purchase-schema";
import { SaveBar } from "./save-bar";
import { SavedItem } from "./saved-item";

type PurchaseFormProps = {
	// What the inputs start with. Later changes to this prop are ignored.
	initialValues: PurchaseValues;
	saveLabel: string;
	cancelHref: string;
	// Saves the checked values. An error it throws is shown to the user.
	onSave: (purchase: PurchaseOutput) => Promise<void>;
};

// The form for both adding and editing. It only handles the inputs: the
// component using it passes in the starting values and what saving does.
export function PurchaseForm({
	initialValues,
	saveLabel,
	cancelHref,
	onSave,
}: PurchaseFormProps) {
	// React Hook Form keeps the input values outside React's own state, so
	// typing in one field doesn't re-render the whole form.
	const form = useForm<PurchaseValues, unknown, PurchaseOutput>({
		defaultValues: initialValues,
		// The schema is a union of two shapes, while the form has one shape
		// with a true/false switch. The cast tells TypeScript they match.
		resolver: zodResolver(purchaseSchema) as Resolver<
			PurchaseValues,
			unknown,
			PurchaseOutput
		>,
	});
	const { control, register, getValues, setValue } = form;
	const { errors, isSubmitted, isSubmitting } = form.formState;
	const items = useFieldArray({ control, name: "items" });
	const groups = useFieldArray({ control, name: "groups" });

	// React pattern: an "effect" runs in the browser after the page appears.
	// The server may be in another time zone, so only the browser knows what
	// today is. The [] list means "run once"; normally it names the values
	// that should make the effect run again.
	useEffect(() => {
		if (!getValues("purchaseDate")) setValue("purchaseDate", today());
	}, [getValues, setValue]);

	// Only runs once every check in purchaseSchema has passed.
	const onSubmit = form.handleSubmit(async (purchase) => {
		try {
			await onSave(purchase);
		} catch (error) {
			toast.error(errorMessage(error));
		}
	});

	const isConsumable = useWatch({ control, name: "isConsumable" });
	const savedCount = initialValues.items.length;
	const deletedCount = isConsumable
		? savedCount
		: savedCount - items.fields.length;
	// The last item can't be removed, only replaced.
	const itemCount = items.fields.length + groups.fields.length;
	const canRemove = itemCount > 1;

	// With a single item, its cost is the purchase's cost, so typing the total
	// fills in both. An item cost that was set to something else is left alone.
	const costInput = register("cost");
	function copyCostToOnlyItem(oldCost: string, newCost: string) {
		if (itemCount !== 1) return;
		const name = items.fields.length ? "items.0.cost" : "groups.0.cost";
		const itemCost = getValues(name);
		if (itemCost.trim() && !isSameAmount(itemCost, oldCost)) return;
		setValue(name, newCost, {
			shouldDirty: true,
			shouldValidate: isSubmitted,
		});
	}

	// The first item is often the thing the purchase is named after, so typing
	// the purchase's title fills in its title too, until it's given its own.
	const titleInput = register("title");
	function copyTitleToFirstItem(oldTitle: string, newTitle: string) {
		if (itemCount === 0) return;
		const name = items.fields.length ? "items.0.title" : "groups.0.title";
		const itemTitle = getValues(name);
		if (itemTitle.trim() && itemTitle.trim() !== oldTitle.trim()) return;
		setValue(name, newTitle, {
			shouldDirty: true,
			shouldValidate: isSubmitted,
		});
	}

	function addGroup() {
		// The first item no longer takes the whole cost, so let it be entered.
		// Saved items keep theirs.
		if (
			itemCount === 1 &&
			groups.fields.length === 1 &&
			isSameAmount(getValues("groups.0.cost"), getValues("cost"))
		) {
			setValue("groups.0.cost", "");
		}
		groups.append(emptyGroup, {
			focusName: `groups.${groups.fields.length}.title`,
		});
	}

	function removeRow(list: typeof items | typeof groups, index: number) {
		list.remove(index);
		// If that leaves one item with a blank cost, it takes the whole cost.
		const left = [...getValues("items"), ...getValues("groups")];
		if (left.length === 1 && !left[0].cost.trim()) {
			setValue(
				getValues("items").length ? "items.0.cost" : "groups.0.cost",
				getValues("cost"),
			);
		}
	}

	return (
		<form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
			<Card>
				<CardContent className="grid gap-5 sm:grid-cols-2">
					<FormField
						id="title"
						label="Title"
						error={errors.title?.message}
						className="sm:col-span-2"
					>
						{/* register() connects an input to the form by name. The
						    ... passes everything it returns as props. */}
						<Input
							id="title"
							autoComplete="off"
							aria-invalid={Boolean(errors.title)}
							{...titleInput}
							onChange={(event) => {
								// Read before titleInput replaces it.
								const oldTitle = getValues("title");
								void titleInput.onChange(event);
								copyTitleToFirstItem(
									oldTitle,
									event.target.value,
								);
							}}
						/>
					</FormField>
					<FormField
						id="cost"
						label="Total cost"
						hint="Including shipping and tax"
						error={errors.cost?.message}
					>
						<Input
							id="cost"
							inputMode="decimal"
							autoComplete="off"
							placeholder="0.00"
							aria-invalid={Boolean(errors.cost)}
							{...costInput}
							onChange={(event) => {
								// Read before costInput replaces it.
								const oldCost = getValues("cost");
								void costInput.onChange(event);
								copyCostToOnlyItem(oldCost, event.target.value);
							}}
						/>
					</FormField>
					<FormField
						id="purchaseDate"
						label="Purchase date"
						error={errors.purchaseDate?.message}
					>
						<Input
							id="purchaseDate"
							type="date"
							aria-invalid={Boolean(errors.purchaseDate)}
							{...register("purchaseDate")}
						/>
					</FormField>
					<FormField id="market" label="Market">
						<NativeSelect id="market" {...register("market")}>
							{Object.entries(marketLabels).map(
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
					<FormField id="seller" label="Seller (optional)">
						<Input
							id="seller"
							autoComplete="off"
							{...register("seller")}
						/>
					</FormField>
					<FormField
						id="listingUrl"
						label="Listing URL (optional)"
						error={errors.listingUrl?.message}
						className="sm:col-span-2"
					>
						<Input
							id="listingUrl"
							type="url"
							autoComplete="off"
							placeholder="https://"
							aria-invalid={Boolean(errors.listingUrl)}
							{...register("listingUrl")}
						/>
					</FormField>
					<Field orientation="horizontal" className="sm:col-span-2">
						<FieldContent>
							<FieldLabel htmlFor="isConsumable">
								Consumable
							</FieldLabel>
							<FieldDescription>
								For supplies like solder or tape. Counted as
								overhead, with no items in inventory.
							</FieldDescription>
						</FieldContent>
						{/* Controller does register()'s job for components that
						    aren't plain inputs. */}
						<Controller
							control={control}
							name="isConsumable"
							render={({ field }) => (
								<Switch
									id="isConsumable"
									checked={field.value}
									onCheckedChange={field.onChange}
								/>
							)}
						/>
					</Field>
				</CardContent>
			</Card>

			{!isConsumable && (
				<section
					aria-labelledby="items"
					className="flex flex-col gap-4"
				>
					<h2 id="items" className="text-lg font-semibold">
						Items
					</h2>
					{items.fields.map((field, index) => (
						<SavedItem
							key={field.id}
							form={form}
							index={index}
							itemType={field.itemType}
							onRemove={
								canRemove
									? () => removeRow(items, index)
									: undefined
							}
						/>
					))}
					{/* field.id is a stable key, so removing a group from the
					    middle doesn't mix up the inputs of the others. */}
					{groups.fields.map((field, index) => (
						<ItemGroup
							key={field.id}
							form={form}
							index={index}
							number={items.fields.length + index + 1}
							canApply={savedCount > 0 || itemCount === 1}
							onRemove={
								canRemove
									? () => removeRow(groups, index)
									: undefined
							}
						/>
					))}
					<Button
						type="button"
						variant="outline"
						size="lg"
						className="self-start"
						onClick={addGroup}
					>
						<Plus /> Add another item
					</Button>
				</section>
			)}

			{deletedCount > 0 && (
				<p role="status" className="text-sm text-destructive">
					Saving will delete {deletedCount}{" "}
					{deletedCount === 1 ? "item" : "items"} from this purchase.
				</p>
			)}

			<SaveBar
				control={control}
				isSubmitting={isSubmitting}
				saveLabel={saveLabel}
			>
				<Button asChild variant="ghost" size="lg">
					<Link href={cancelHref}>Cancel</Link>
				</Button>
			</SaveBar>
		</form>
	);
}

// Compares amounts as typed, so "100" and "100.00" match.
function isSameAmount(a: string, b: string) {
	return a === b || (parseDollars(a) ?? a) === (parseDollars(b) ?? b);
}
