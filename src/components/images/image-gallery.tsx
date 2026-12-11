"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { ImageOwner } from "@convex/image";
import { ImageViewer } from "./image-viewer";
import { UploadButton } from "./upload-button";

type ImageGalleryProps = {
	owner: ImageOwner;
	// One image, such as "photo" or "receipt".
	label: string;
};

// Thumbnails with an upload button. Used for device photos and receipts.
export function ImageGallery({ owner, label }: ImageGalleryProps) {
	const images = useQuery(api.image.list, { owner });

	// Keeps only the ID, and looks the image up again on each render. So the
	// viewer shows the latest note, and closes when the image is deleted.
	const [openId, setOpenId] = useState<string | null>(null);
	const openImage = images?.find((image) => image._id === openId);

	return (
		<div className="flex flex-col gap-3">
			{images === undefined ? (
				<p className="text-sm text-muted-foreground">Loading…</p>
			) : images.length === 0 ? (
				<p className="text-sm text-muted-foreground">
					No {label}s yet.
				</p>
			) : (
				<ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
					{images.map((image, index) => (
						<li key={image._id}>
							<button
								type="button"
								aria-label={`Open ${label} ${index + 1}${image.note ? `: ${image.note}` : ""}`}
								className="block w-full rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
								onClick={() => setOpenId(image._id)}
							>
								{/* next/image would resize these through a server,
								    which can't load them from this PC's address. */}
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img
									src={image.url ?? undefined}
									alt=""
									loading="lazy"
									className="aspect-square w-full rounded-lg border bg-muted object-cover"
								/>
								{image.note && (
									<span className="mt-1 block truncate text-left text-xs text-muted-foreground">
										{image.note}
									</span>
								)}
							</button>
						</li>
					))}
				</ul>
			)}
			<UploadButton owner={owner} label={label} />
			{openImage && (
				<ImageViewer
					image={openImage}
					label={label}
					onClose={() => setOpenId(null)}
				/>
			)}
		</div>
	);
}
