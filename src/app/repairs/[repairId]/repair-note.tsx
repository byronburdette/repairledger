import { useMutation } from "convex/react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/errors";

type RepairNoteProps = {
	repairId: Id<"repair">;
	savedNote: string | undefined;
};

export function RepairNote({ repairId, savedNote = "" }: RepairNoteProps) {
	const saveNote = useMutation(api.repair.setNote);
	const [note, setNote] = useState(savedNote);
	const isChanged = note.trim() !== savedNote;

	async function onSubmit(event: React.FormEvent) {
		event.preventDefault();
		try {
			await saveNote({ repairId, note });
			toast.success("Saved note");
		} catch (error) {
			toast.error(errorMessage(error));
		}
	}

	return (
		<form onSubmit={onSubmit} className="flex flex-col gap-2">
			<label htmlFor="repairNote" className="px-1 text-lg font-semibold">
				Note
			</label>
			<Textarea
				id="repairNote"
				placeholder="What was wrong, what you did, and any parts you reused from scrap"
				className="bg-card"
				value={note}
				onChange={(event) => setNote(event.target.value)}
			/>
			<Button
				type="submit"
				variant="outline"
				size="lg"
				className="self-start"
				disabled={!isChanged}
			>
				Save note
			</Button>
		</form>
	);
}
