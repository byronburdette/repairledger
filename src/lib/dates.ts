/** Today in this device's time zone, as YYYY-MM-DD. */
export function today(): string {
	const now = new Date();
	const month = String(now.getMonth() + 1).padStart(2, "0");
	const day = String(now.getDate()).padStart(2, "0");
	return `${now.getFullYear()}-${month}-${day}`;
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
	dateStyle: "medium",
	timeZone: "UTC",
});

/** Formats a YYYY-MM-DD date for display: "Dec 9, 2026". */
export function formatDate(date: string): string {
	// Read and shown in UTC, so the day can't shift with the time zone.
	return dateFormat.format(new Date(`${date}T00:00:00Z`));
}
