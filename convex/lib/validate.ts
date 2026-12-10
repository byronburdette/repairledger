import { ConvexError } from "convex/values";

// Checks the schema can't express. The form checks the same things to give
// quick feedback, but these are the ones that protect the data.
//
// ConvexError is for messages meant to be shown to the user. Other errors are
// hidden behind a generic message in production.

/** Most units one purchase can create, as a guard against typos. */
export const maxUnits = 500;

/** True for real calendar dates written as YYYY-MM-DD. */
export function isDate(text: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
	// JavaScript rolls 2026-02-30 over to March 2, so compare it back.
	const date = new Date(`${text}T00:00:00Z`);
	return (
		!Number.isNaN(date.getTime()) &&
		date.toISOString().slice(0, 10) === text
	);
}

/** True for http and https links, so a saved link is always safe to open. */
export function isWebLink(text: string): boolean {
	return URL.canParse(text) && /^https?:$/.test(new URL(text).protocol);
}

/** Trims the text, and throws if nothing is left. */
export function requireText(text: string, label: string): string {
	const trimmed = text.trim();
	if (!trimmed) throw new ConvexError(`${label} is required.`);
	return trimmed;
}

/** Trims the text, and turns blank text into undefined so it isn't stored. */
export function optionalText(text: string | undefined): string | undefined {
	return text?.trim() || undefined;
}
