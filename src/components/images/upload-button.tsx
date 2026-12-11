import { useMutation } from "convex/react";
import { ImagePlus } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import type { ImageOwner } from "@convex/image";
import { imageProblem, imageTypes } from "@convex/lib/image";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/errors";

type UploadButtonProps = { owner: ImageOwner; label: string };

export function UploadButton({ owner, label }: UploadButtonProps) {
	const addImage = useMutation(api.image.add);
	const [isUploading, setIsUploading] = useState(false);

	// React pattern: a "ref" gives access to the real page element. It's for
	// things props can't do, like opening the file picker.
	const input = useRef<HTMLInputElement>(null);

	async function upload(files: File[]) {
		setIsUploading(true);
		// One at a time, so one bad file doesn't stop the rest.
		for (const file of files) {
			const problem = imageProblem(file.type, file.size);
			if (problem) {
				toast.error(`${file.name}: ${problem}`);
				continue;
			}
			try {
				await addImage({
					owner,
					type: file.type,
					bytes: await file.arrayBuffer(),
				});
			} catch (error) {
				toast.error(`${file.name}: ${errorMessage(error)}`);
			}
		}
		setIsUploading(false);
	}

	return (
		<>
			<input
				ref={input}
				type="file"
				multiple
				accept={imageTypes.join(",")}
				className="hidden"
				onChange={(event) => {
					const files = [...(event.target.files ?? [])];
					// Lets the same file be picked again later.
					event.target.value = "";
					void upload(files);
				}}
			/>
			<Button
				type="button"
				variant="outline"
				size="lg"
				className="self-start"
				disabled={isUploading}
				onClick={() => input.current?.click()}
			>
				<ImagePlus /> {isUploading ? "Uploading…" : `Add ${label}s`}
			</Button>
		</>
	);
}
