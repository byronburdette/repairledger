// Builds CSV files for spreadsheets (RFC 4180), and downloads them.

/** A money amount in cents, written as a plain number like -12.50. */
export type Money = { cents: number };
export type Cell = string | Money | undefined;

export function money(cents: number): Money {
	return { cents };
}

function formatMoney(cents: number) {
	const sign = cents < 0 ? "-" : "";
	const abs = Math.abs(cents);
	return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

function formatCell(cell: Cell): string {
	if (cell === undefined) return "";
	let text = typeof cell === "string" ? cell : formatMoney(cell.cents);
	// A spreadsheet runs text that starts with = + - @ (or a tab or return)
	// as a formula. Titles can come from anywhere, so a leading ' keeps them
	// as text. Money is built here, so it's left as a number.
	if (typeof cell === "string" && /^[=+\-@\t\r]/.test(text)) {
		text = `'${text}`;
	}
	// Quote fields with commas, quotes or line breaks; double any quotes.
	return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** A CSV file: a header row, then one line per row, with CRLF endings. */
export function toCsv(headers: string[], rows: Cell[][]): string {
	return [headers, ...rows]
		.map((row) => row.map(formatCell).join(","))
		.join("\r\n")
		.concat("\r\n");
}

/** Saves text as a file. The BOM tells Excel the file is UTF-8. */
export function downloadCsv(fileName: string, csv: string) {
	const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" });
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = fileName;
	link.click();
	URL.revokeObjectURL(url);
}
