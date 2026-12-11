import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ExternalLink, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import { FormField } from "@/components/form-field";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/errors";

type ImageViewerProps = {
	image: FunctionReturnType<typeof api.image.list>[number];
	label: string;
	onClose: () => void;
};

export function ImageViewer({ image, label, onClose }: ImageViewerProps) {
	const setImageNote = useMutation(api.image.setNote);
	const removeImage = useMutation(api.image.remove);
	const [note, setNote] = useState(image.note ?? "");
	const isChanged = note.trim() !== (image.note ?? "");

	async function onSaveNote(event: React.FormEvent) {
		event.preventDefault();
		try {
			await setImageNote({ imageId: image._id, note });
			toast.success("Saved note");
		} catch (error) {
			toast.error(errorMessage(error));
		}
	}

	async function onDelete() {
		try {
			// The gallery closes this viewer once the image is gone.
			await removeImage({ imageId: image._id });
			toast.success(`Deleted ${label}`);
		} catch (error) {
			toast.error(errorMessage(error));
		}
	}

	return (
		<Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
			<DialogContent
				aria-describedby={undefined}
				// Otherwise the note gets focus, and a phone opens its keyboard
				// over the image.
				onOpenAutoFocus={(event) => {
					event.preventDefault();
					(event.currentTarget as HTMLElement).focus();
				}}
				className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl"
			>
				<DialogHeader>
					<DialogTitle className="capitalize">{label}</DialogTitle>
				</DialogHeader>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					src={image.url ?? undefined}
					alt={image.note ?? label}
					className="max-h-[60dvh] w-full rounded-lg bg-muted object-contain"
				/>
				<form onSubmit={onSaveNote} className="flex items-end gap-2">
					<FormField id="imageNote" label="Note (optional)">
						<Input
							id="imageNote"
							autoComplete="off"
							value={note}
							onChange={(event) => setNote(event.target.value)}
						/>
					</FormField>
					<Button
						type="submit"
						variant="outline"
						className="h-10 md:h-8"
						disabled={!isChanged}
					>
						Save note
					</Button>
				</form>
				<div className="flex justify-between gap-2">
					<Button asChild variant="ghost" size="lg">
						<a
							href={image.url ?? undefined}
							target="_blank"
							rel="noreferrer"
						>
							<ExternalLink /> Open full size
						</a>
					</Button>
					<AlertDialog>
						<AlertDialogTrigger asChild>
							<Button variant="destructive" size="lg">
								<Trash2 /> Delete
							</Button>
						</AlertDialogTrigger>
						<AlertDialogContent>
							<AlertDialogHeader>
								<AlertDialogTitle>
									Delete this {label}?
								</AlertDialogTitle>
								<AlertDialogDescription>
									This can&apos;t be undone.
								</AlertDialogDescription>
							</AlertDialogHeader>
							<AlertDialogFooter>
								<AlertDialogCancel size="lg">
									Cancel
								</AlertDialogCancel>
								<AlertDialogAction
									size="lg"
									variant="destructive"
									onClick={onDelete}
								>
									Delete {label}
								</AlertDialogAction>
							</AlertDialogFooter>
						</AlertDialogContent>
					</AlertDialog>
				</div>
			</DialogContent>
		</Dialog>
	);
}
