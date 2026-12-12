import type { LineType } from "./options";

/** How a sale line is named in lists: scrap lines by the part sold. */
export function lineName(line: {
	lineType: LineType;
	title: string;
	note?: string;
}) {
	return line.lineType === "scrap"
		? `${line.note} from ${line.title}`
		: line.title;
}

/** A sale's name: its first line, and how many more there are. */
export function saleName(lines: Parameters<typeof lineName>[0][]) {
	if (lines.length === 0) return "Empty sale";
	const first = lineName(lines[0]);
	return lines.length === 1 ? first : `${first} + ${lines.length - 1} more`;
}
