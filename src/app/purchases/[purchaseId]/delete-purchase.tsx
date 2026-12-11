import { useMutation } from "convex/react";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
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

type DeletePurchaseProps = {
	purchase: Doc<"purchase">;
	isDeleting: boolean;
	setIsDeleting: (isDeleting: boolean) => void;
};

export function DeletePurchase({
	purchase,
	isDeleting,
	setIsDeleting,
}: DeletePurchaseProps) {
	const router = useRouter();
	const deletePurchase = useMutation(api.purchase.remove);

	async function onDelete() {
		setIsDeleting(true);
		try {
			await deletePurchase({ purchaseId: purchase._id });
			toast.success(`Deleted "${purchase.title}"`);
			router.replace("/purchases");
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
					<Trash2 /> Delete purchase
				</Button>
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>Delete this purchase?</AlertDialogTitle>
					<AlertDialogDescription className="wrap-anywhere">
						This permanently deletes &quot;{purchase.title}&quot;
						{!purchase.isConsumable && " and all its items"}.
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel size="lg">Cancel</AlertDialogCancel>
					<AlertDialogAction
						size="lg"
						variant="destructive"
						onClick={onDelete}
					>
						Delete
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
