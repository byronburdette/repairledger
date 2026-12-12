import { useMutation } from "convex/react";
import { CheckCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { isDate } from "@convex/lib/validate";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { today } from "@/lib/dates";
import { errorMessage } from "@/lib/errors";

// Sets the sale date of a listed sale. One date doesn't need React Hook
// Form, so it's plain state.
export function MarkSold({ saleId }: { saleId: Id<"sale"> }) {
	const markSold = useMutation(api.sale.markSold);
	const [isOpen, setIsOpen] = useState(false);
	const [saleDate, setSaleDate] = useState("");
	const [error, setError] = useState<string>();
	const [isSaving, setIsSaving] = useState(false);

	async function save(event: React.FormEvent) {
		event.preventDefault();
		if (!isDate(saleDate)) {
			setError("Enter a date");
			return;
		}
		setIsSaving(true);
		try {
			await markSold({ saleId, saleDate });
			toast.success("Marked as sold");
			setIsOpen(false);
		} catch (error) {
			setError(errorMessage(error));
		}
		setIsSaving(false);
	}

	return (
		<Dialog
			open={isOpen}
			onOpenChange={(open) => {
				// Start with today's date each time it opens.
				if (open) {
					setSaleDate(today());
					setError(undefined);
				}
				setIsOpen(open);
			}}
		>
			<DialogTrigger asChild>
				<Button size="lg">
					<CheckCircle /> Mark as sold
				</Button>
			</DialogTrigger>
			<DialogContent className="sm:max-w-sm">
				<form onSubmit={save} noValidate className="grid gap-4">
					<DialogHeader>
						<DialogTitle>Mark as sold</DialogTitle>
						<DialogDescription>When did it sell?</DialogDescription>
					</DialogHeader>
					<FormField
						id="markSoldDate"
						label="Sale date"
						error={error}
					>
						<Input
							id="markSoldDate"
							type="date"
							aria-invalid={Boolean(error)}
							value={saleDate}
							onChange={(event) =>
								setSaleDate(event.target.value)
							}
						/>
					</FormField>
					<DialogFooter>
						<Button type="submit" size="lg" disabled={isSaving}>
							{isSaving ? "Saving…" : "Save"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
