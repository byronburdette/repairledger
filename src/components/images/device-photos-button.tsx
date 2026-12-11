import { Camera } from "lucide-react";
import type { Id } from "@convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { ImageGallery } from "./image-gallery";

type DevicePhotosButtonProps = {
	deviceId: Id<"device">;
	title: string;
	photoCount: number;
};

// The gallery is only created when the dialog opens, so a long list of devices
// doesn't load all their photos.
export function DevicePhotosButton({
	deviceId,
	title,
	photoCount,
}: DevicePhotosButtonProps) {
	const count = `${photoCount} ${photoCount === 1 ? "photo" : "photos"}`;
	return (
		<Dialog>
			<DialogTrigger asChild>
				<Button
					variant="outline"
					aria-label={`${photoCount ? count : "Add photos"}: ${title}`}
				>
					<Camera /> {photoCount ? count : "Add photos"}
				</Button>
			</DialogTrigger>
			<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>Photos</DialogTitle>
					<DialogDescription className="wrap-anywhere">
						{title}
					</DialogDescription>
				</DialogHeader>
				<ImageGallery owner={{ deviceId }} label="photo" />
			</DialogContent>
		</Dialog>
	);
}
