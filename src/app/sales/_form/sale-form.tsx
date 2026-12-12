"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRef } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import { formatCents } from "@convex/lib/money";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
	NativeSelect,
	NativeSelectOption,
} from "@/components/ui/native-select";
import { today } from "@/lib/dates";
import { errorMessage } from "@/lib/errors";
import { marketLabels } from "@/lib/options";
import { cn } from "@/lib/utils";
import { AddLine } from "./add-line";
import {
	saleSchema,
	type LineValues,
	type SaleOutput,
	type SaleValues,
} from "./sale-schema";
import { SaleLine } from "./sale-line";
import { useSaleTotals } from "./use-sale-totals";

type SaleFormProps = {
	initialValues: SaleValues;
	saveLabel: string;
	cancelHref: string;
	onSave: (sale: SaleOutput) => Promise<void>;
};

export function SaleForm({
	initialValues,
	saveLabel,
	cancelHref,
	onSave,
}: SaleFormProps) {
	const form = useForm<SaleValues, unknown, SaleOutput>({
		defaultValues: initialValues,
		resolver: zodResolver(saleSchema),
	});
	const { control, register, setFocus, setValue } = form;
	const { errors, isSubmitting } = form.formState;
	const lines = useFieldArray({ control, name: "lines" });
	const totals = useSaleTotals(control);

	// The input to focus once the "Add item" dialog has closed. A ref holds a
	// value between renders without causing one, unlike state.
	const focusAfterAdd = useRef<string | null>(null);

	const onSubmit = form.handleSubmit(async (sale) => {
		try {
			await onSave(sale);
		} catch (error) {
			toast.error(errorMessage(error));
		}
	});

	function addLine(line: LineValues) {
		focusAfterAdd.current = `lines.${lines.fields.length}.price`;
		lines.append(line, { shouldFocus: false });
	}

	return (
		<form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
			<Card>
				<CardContent className="grid gap-5 sm:grid-cols-2">
					<FormField
						id="saleDate"
						label="Sale date"
						hint="Leave empty while it's only listed"
						error={errors.saleDate?.message}
					>
						<div className="flex gap-2">
							<Input
								id="saleDate"
								type="date"
								aria-invalid={Boolean(errors.saleDate)}
								{...register("saleDate")}
							/>
							<Button
								type="button"
								variant="outline"
								className="h-10 md:h-8"
								onClick={() =>
									setValue("saleDate", today(), {
										shouldDirty: true,
									})
								}
							>
								Today
							</Button>
						</div>
					</FormField>
					<FormField id="market" label="Market">
						<NativeSelect
							id="market"
							className="w-full"
							{...register("market")}
						>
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
					<FormField
						id="fees"
						label="Fees (optional)"
						hint="What the marketplace kept"
						error={errors.fees?.message}
					>
						<Input
							id="fees"
							inputMode="decimal"
							autoComplete="off"
							placeholder="0.00"
							aria-invalid={Boolean(errors.fees)}
							{...register("fees")}
						/>
					</FormField>
					<FormField
						id="shippingCost"
						label="Shipping cost (optional)"
						hint="What you paid to ship it"
						error={errors.shippingCost?.message}
					>
						<Input
							id="shippingCost"
							inputMode="decimal"
							autoComplete="off"
							placeholder="0.00"
							aria-invalid={Boolean(errors.shippingCost)}
							{...register("shippingCost")}
						/>
					</FormField>
					<FormField
						id="customer"
						label="Customer (optional)"
						className="sm:col-span-2"
					>
						<Input
							id="customer"
							autoComplete="off"
							{...register("customer")}
						/>
					</FormField>
				</CardContent>
			</Card>

			<section aria-labelledby="lines" className="flex flex-col gap-4">
				<h2 id="lines" className="text-lg font-semibold">
					Items
				</h2>
				{lines.fields.map((field, index) => (
					<SaleLine
						key={field.id}
						form={form}
						index={index}
						line={field}
						share={totals.shares?.[index]}
						onRemove={() => lines.remove(index)}
					/>
				))}
				{errors.lines?.root?.message || errors.lines?.message ? (
					<p role="alert" className="text-sm text-destructive">
						{errors.lines?.root?.message ?? errors.lines?.message}
					</p>
				) : null}
				<AddLine
					chosenIds={lines.fields
						.filter((line) => line.lineType !== "scrap")
						.map((line) => line.itemId)}
					onAdd={addLine}
					onClosed={() => {
						const name = focusAfterAdd.current;
						focusAfterAdd.current = null;
						if (name) setFocus(name as `lines.${number}.price`);
						return Boolean(name);
					}}
				/>
			</section>

			<div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-3 rounded-xl border bg-card p-3 shadow-lg md:bottom-4">
				<p aria-live="polite" className="min-w-0 text-sm">
					<span className="text-muted-foreground">Total</span>{" "}
					<span className="font-semibold tabular-nums">
						{formatCents(totals.total)}
					</span>{" "}
					<span className="block text-muted-foreground sm:ml-1 sm:inline">
						You get{" "}
						<span
							className={cn(
								"tabular-nums",
								totals.net < 0 && "text-destructive",
							)}
						>
							{formatCents(totals.net)}
						</span>
					</span>
				</p>
				<div className="flex shrink-0 gap-2">
					<Button asChild variant="ghost" size="lg">
						<Link href={cancelHref}>Cancel</Link>
					</Button>
					<Button type="submit" size="lg" disabled={isSubmitting}>
						{isSubmitting ? "Saving…" : saveLabel}
					</Button>
				</div>
			</div>
		</form>
	);
}
