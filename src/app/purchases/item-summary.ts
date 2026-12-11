type ItemCounts = { device: number; part: number; tool: number };

/** Describes a purchase's items: "2 devices, 1 part". */
export function itemSummary({ device, part, tool }: ItemCounts): string {
	return [
		countLabel(device, "device"),
		countLabel(part, "part"),
		countLabel(tool, "tool"),
	]
		.filter(Boolean)
		.join(", ");
}

function countLabel(count: number, name: string) {
	if (count === 0) return "";
	return `${count} ${name}${count === 1 ? "" : "s"}`;
}
