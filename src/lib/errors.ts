import { ConvexError } from "convex/values";

/** The message to show when saving fails. */
export function errorMessage(error: unknown): string {
	if (error instanceof ConvexError && typeof error.data === "string") {
		return error.data;
	}
	console.error(error);
	return "Something went wrong, and nothing was saved.";
}
