import { expect, test } from "vitest";
import { axisDollars, niceTicks } from "./chart-ticks";

test("niceTicks gives round steps that cover zero and the data", () => {
	expect(niceTicks([-1200, 15751])).toEqual([
		-5000, 0, 5000, 10000, 15000, 20000,
	]);
	expect(niceTicks([0])).toEqual([0]);
	expect(niceTicks([-250000, -10000])).toEqual([
		-300000, -200000, -100000, 0,
	]);
	expect(niceTicks([123456789])).toEqual([0, 50000000, 100000000, 150000000]);
});

test("axisDollars shows whole dollars, shortened from $10,000", () => {
	expect(
		[0, 5000, -5000, 250000, 1000000, -2500000].map(axisDollars),
	).toEqual(["$0", "$50", "−$50", "$2,500", "$10K", "−$25K"]);
});
