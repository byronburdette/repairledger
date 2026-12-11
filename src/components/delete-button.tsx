import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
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
import { errorMessage } from "@/lib/errors";

type DeleteButtonProps = {
	// What's being deleted, such as "purchase".
	label: string;
	title: string;
	description: string;
	listHref: string; // opened afterward
	isDeleting: boolean;
	setIsDeleting: (isDeleting: boolean) => void;
	onDelete: () => Promise<unknown>;
};

// A detail page's delete button, which asks for confirmation first.
export function DeleteButton({
	label,
	title,
	description,
	listHref,
	isDeleting,
	setIsDeleting,
	onDelete,
}: DeleteButtonProps) {
	const router = useRouter();

	async function onConfirm() {
		setIsDeleting(true);
		try {
			await onDelete();
			toast.success(`Deleted ${label} "${title}"`);
			router.replace(listHref);
		} catch (error) {
			toast.error(errorMessage(error));
			setIsDeleting(false);
		}
	}

	return (
		<AlertDialog>
			<AlertDialogTrigger asChild>
				<Button
					variant="destructive"
					size="lg"
					className="self-start"
					disabled={isDeleting}
				>
					<Trash2 /> Delete {label}
				</Button>
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>Delete this {label}?</AlertDialogTitle>
					<AlertDialogDescription className="wrap-anywhere">
						{description}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel size="lg">Cancel</AlertDialogCancel>
					<AlertDialogAction
						size="lg"
						variant="destructive"
						onClick={onConfirm}
					>
						Delete
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
