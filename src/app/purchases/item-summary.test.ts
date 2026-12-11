import { expect, test } from "vitest";
import { itemSummary } from "./item-summary";

test.each([
	[{ device: 2, part: 3, tool: 0 }, "2 devices, 3 parts"],
	[{ device: 1, part: 1, tool: 1 }, "1 device, 1 part, 1 tool"],
	[{ device: 0, part: 0, tool: 2 }, "2 tools"],
	[{ device: 0, part: 0, tool: 0 }, ""],
])("summarizes %o", (counts, summary) => {
	expect(itemSummary(counts)).toBe(summary);
});
