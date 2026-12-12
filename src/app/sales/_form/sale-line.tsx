import { X } from "lucide-react";
import { formatCents } from "@convex/lib/money";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { lineTypeLabels } from "@/lib/options";
import type { LineValues, SaleFormReturn } from "./sale-schema";

type SaleLineProps = {
	form: SaleFormReturn;
	index: number;
	line: LineValues;
	// This line's part of the fees and shipping, once amounts are filled in.
	share: number | undefined;
	onRemove: () => void;
};

export function SaleLine({
	form,
	index,
	line,
	share,
	onRemove,
}: SaleLineProps) {
	const { register, formState } = form;
	const errors = formState.errors.lines?.[index];
	const id = (field: string) => `lines-${index}-${field}`;
	const isScrap = line.lineType === "scrap";

	return (
		<Card role="group" aria-label={`Line ${index + 1}`}>
			<CardContent className="grid gap-4 sm:grid-cols-3">
				<div className="col-span-full flex items-start justify-between gap-3">
					<div className="min-w-0 wrap-anywhere">
						<p className="text-sm text-muted-foreground">
							{lineTypeLabels[line.lineType]}
						</p>
						<p className="font-medium">{line.title}</p>
						<p className="text-sm text-muted-foreground">
							{line.detail}
						</p>
					</div>
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label={`Remove line ${index + 1}`}
						onClick={onRemove}
					>
						<X />
					</Button>
				</div>
				<FormField
					id={id("price")}
					label="Price"
					hint={
						share
							? `${formatCents(share)} of fees and shipping`
							: "Including shipping the buyer paid"
					}
					error={errors?.price?.message}
				>
					<Input
						id={id("price")}
						inputMode="decimal"
						autoComplete="off"
						placeholder="0.00"
						aria-invalid={Boolean(errors?.price)}
						{...register(`lines.${index}.price`)}
					/>
				</FormField>
				<FormField
					id={id("note")}
					label={isScrap ? "Part pulled from it" : "Note (optional)"}
					error={errors?.note?.message}
					className="sm:col-span-2"
				>
					<Input
						id={id("note")}
						autoComplete="off"
						placeholder={isScrap ? "Camera, battery, screen…" : ""}
						aria-invalid={Boolean(errors?.note)}
						{...register(`lines.${index}.note`)}
					/>
				</FormField>
			</CardContent>
		</Card>
	);
}
