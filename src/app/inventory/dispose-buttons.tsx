import { useMutation } from "convex/react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import type { ItemRef } from "@convex/lib/item";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogClose,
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
import type { InventoryItem } from "@/lib/filter-items";

export function DisposeButton({ item }: { item: InventoryItem }) {
	return (
		<Dialog>
			<DialogTrigger asChild>
				<Button
					variant="outline"
					size="lg"
					aria-label={`Dispose of ${item.title}`}
				>
					Dispose
				</Button>
			</DialogTrigger>
			<DialogContent>
				<DialogHeader>
					<DialogTitle className="pr-8">Dispose of item</DialogTitle>
					<DialogDescription className="wrap-anywhere">
						For when you trash or donate &quot;{item.title}&quot;.
						It leaves your inventory from this date.
					</DialogDescription>
				</DialogHeader>
				<DisposeForm item={item} />
			</DialogContent>
		</Dialog>
	);
}

// A separate component, because the dialog's content is created each time it
// opens. That gives the form fresh state, starting with today's date.
function DisposeForm({ item }: { item: InventoryItem }) {
	const dispose = useMutation(api.inventory.dispose);
	const [disposeDate, setDisposeDate] = useState(today);
	const [isSaving, setIsSaving] = useState(false);

	// One field doesn't need React Hook Form. The browser checks `required`,
	// `min` and `max` before it lets the form submit.
	async function onSubmit(event: React.FormEvent) {
		event.preventDefault(); // stops the browser from loading a new page
		setIsSaving(true);
		try {
			await dispose({ item: itemRef(item), disposeDate });
			// The item leaves the list, which takes this dialog with it.
			toast.success(`Disposed of "${item.title}"`);
		} catch (error) {
			toast.error(errorMessage(error));
			setIsSaving(false);
		}
	}

	return (
		<form onSubmit={onSubmit} className="flex flex-col gap-4">
			<FormField id="disposeDate" label="Dispose date">
				<Input
					id="disposeDate"
					type="date"
					required
					min={item.purchase.purchaseDate}
					max={today()}
					value={disposeDate}
					onChange={(event) => setDisposeDate(event.target.value)}
				/>
			</FormField>
			<DialogFooter>
				<DialogClose asChild>
					<Button type="button" variant="outline" size="lg">
						Cancel
					</Button>
				</DialogClose>
				<Button type="submit" size="lg" disabled={isSaving}>
					Dispose
				</Button>
			</DialogFooter>
		</form>
	);
}

export function UndoDisposeButton({ item }: { item: InventoryItem }) {
	const undoDispose = useMutation(api.inventory.undoDispose);
	const [isSaving, setIsSaving] = useState(false);

	async function onClick() {
		setIsSaving(true);
		try {
			await undoDispose({ item: itemRef(item) });
			toast.success(`"${item.title}" is back in inventory`);
		} catch (error) {
			toast.error(errorMessage(error));
			setIsSaving(false);
		}
	}

	return (
		<Button
			variant="outline"
			size="lg"
			aria-label={`Undo disposing of ${item.title}`}
			disabled={isSaving}
			onClick={onClick}
		>
			Undo
		</Button>
	);
}

// Convex rejects fields that a function doesn't ask for, so this picks only
// the two it needs.
function itemRef({ itemType, itemId }: InventoryItem) {
	return { itemType, itemId } as ItemRef;
}
