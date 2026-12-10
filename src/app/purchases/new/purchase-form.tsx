"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "convex/react";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import {
	Controller,
	useFieldArray,
	useForm,
	useWatch,
	type Resolver,
} from "react-hook-form";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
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
import { emptyGroup, emptyPurchase, purchaseSchema } from "./purchase-schema";
import type { PurchaseOutput, PurchaseValues } from "./purchase-schema";
import { SaveBar } from "./save-bar";

export function PurchaseForm() {
	const router = useRouter();
	const createPurchase = useMutation(api.purchase.create);

	// React Hook Form keeps the input values outside React's own state, so
	// typing in one field doesn't re-render the whole form.
	const form = useForm<PurchaseValues, unknown, PurchaseOutput>({
		defaultValues: emptyPurchase,
		// The schema is a union of two shapes, while the form has one shape
		// with a true/false switch. The cast tells TypeScript they match.
		resolver: zodResolver(purchaseSchema) as Resolver<
			PurchaseValues,
			unknown,
			PurchaseOutput
		>,
	});
	const { control, register, setValue } = form;
	const { errors, isSubmitting } = form.formState;
	const groups = useFieldArray({ control, name: "groups" });

	// React pattern: an "effect" runs in the browser after the page appears.
	// The server may be in another time zone, so only the browser knows what
	// today is. The [] list means "run once"; normally it names the values
	// that should make the effect run again.
	useEffect(() => {
		setValue("purchaseDate", today());
	}, [setValue]);

	// Only runs once every check in purchaseSchema has passed.
	const onSubmit = form.handleSubmit(async (purchase) => {
		try {
			await createPurchase(purchase);
			toast.success(`Saved "${purchase.title}"`);
			router.push("/purchases");
		} catch (error) {
			toast.error(errorMessage(error));
		}
	});

	const isConsumable = useWatch({ control, name: "isConsumable" });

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
							{...register("title")}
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
							{...register("cost")}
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
					{/* field.id is a stable key, so removing a group from the
					    middle doesn't mix up the inputs of the others. */}
					{groups.fields.map((field, index) => (
						<ItemGroup
							key={field.id}
							form={form}
							index={index}
							onRemove={
								groups.fields.length > 1
									? () => groups.remove(index)
									: undefined
							}
						/>
					))}
					<Button
						type="button"
						variant="outline"
						size="lg"
						className="self-start"
						onClick={() =>
							groups.append(emptyGroup, {
								focusName: `groups.${groups.fields.length}.title`,
							})
						}
					>
						<Plus /> Add another item
					</Button>
				</section>
			)}

			<SaveBar control={control} isSubmitting={isSubmitting}>
				<Button asChild variant="ghost" size="lg">
					<Link href="/purchases">Cancel</Link>
				</Button>
			</SaveBar>
		</form>
	);
}
