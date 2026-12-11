// Image limits, checked by both the app and the database functions.

// Every type here can be shown by all browsers. An iPhone converts its HEIC
// photos to JPEG when a page only accepts these.
export const imageTypes = [
	"image/jpeg",
	"image/png",
	"image/webp",
	"image/gif",
];

// Convex accepts up to 16 MB per call, so this leaves some room.
const maxImageBytes = 10 * 1024 * 1024;

/** What's wrong with a file, or null if it can be saved. */
export function imageProblem(type: string, size: number): string | null {
	if (!imageTypes.includes(type)) {
		return "Choose a JPEG, PNG, WebP or GIF image.";
	}
	if (size === 0) return "This file is empty.";
	if (size > maxImageBytes) return "Images can be up to 10 MB.";
	return null;
}
