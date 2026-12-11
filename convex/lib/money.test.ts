import { describe, expect, test } from "vitest";
import {
	centsToInput,
	formatCents,
	parseDollars,
	splitByPrice,
	splitEvenly,
} from "./money";

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe("parseDollars", () => {
	test.each([
		["10", 1000],
		["10.5", 1050],
		["10.50", 1050],
		[".99", 99],
		["5.", 500],
		["0", 0],
		[" $1,234.56 ", 123456],
		["1234567.89", 123456789],
	])("reads %j as %i cents", (text, cents) => {
		expect(parseDollars(text)).toBe(cents);
	});

	test.each(["", ".", "$", "abc", "-5", "1.234", "1,5", "12,34.00", "1e3"])(
		"rejects %j",
		(text) => {
			expect(parseDollars(text)).toBeNull();
		},
	);

	test("is exact for every amount from $0.00 to $2,000.00", () => {
		for (let cents = 0; cents <= 200_000; cents++) {
			const text = centsToInput(cents);
			if (parseDollars(text) !== cents) {
				throw new Error(`${text} became ${parseDollars(text)}`);
			}
		}
	});
});

test("formatCents shows dollars with 2 decimal places", () => {
	expect(formatCents(0)).toBe("$0.00");
	expect(formatCents(5)).toBe("$0.05");
	expect(formatCents(123450)).toBe("$1,234.50");
	expect(formatCents(-1999)).toBe("-$19.99");
});

test("centsToInput writes plain dollars", () => {
	expect(centsToInput(0)).toBe("0.00");
	expect(centsToInput(5)).toBe("0.05");
	expect(centsToInput(123450)).toBe("1234.50");
});

describe("splitEvenly", () => {
	test("gives leftover cents to the first rows", () => {
		expect(splitEvenly(1000, 3)).toEqual([334, 333, 333]);
		expect(splitEvenly(1001, 3)).toEqual([334, 334, 333]);
		expect(splitEvenly(900, 3)).toEqual([300, 300, 300]);
	});

	test("handles more rows than cents", () => {
		expect(splitEvenly(2, 4)).toEqual([1, 1, 0, 0]);
	});

	test("always adds up to the total", () => {
		for (let total = 0; total <= 500; total++) {
			for (let count = 1; count <= 25; count++) {
				expect(sum(splitEvenly(total, count))).toBe(total);
			}
		}
	});

	test("rejects invalid input", () => {
		expect(() => splitEvenly(1000, 0)).toThrow();
		expect(() => splitEvenly(10.5, 2)).toThrow();
		expect(() => splitEvenly(-100, 2)).toThrow();
	});
});

describe("splitByPrice", () => {
	test("splits in proportion to price", () => {
		expect(splitByPrice(1000, [7500, 2500])).toEqual([750, 250]);
	});

	test("gives leftover cents to the first lines", () => {
		expect(splitByPrice(1000, [500, 500, 500])).toEqual([334, 333, 333]);
	});

	test("gives $0 lines nothing unless every line is $0", () => {
		expect(splitByPrice(101, [0, 500, 500])).toEqual([0, 51, 50]);
		expect(splitByPrice(101, [0, 0])).toEqual([51, 50]);
	});

	test("handles a sale with no lines", () => {
		expect(splitByPrice(500, [])).toEqual([]);
	});

	test("always adds up to the total", () => {
		const priceLists = [
			[1, 1, 1],
			[999, 1, 12345],
			[0, 3, 0, 7],
			[33333, 33333, 33334],
			[1, 1_000_000_000],
		];
		for (const prices of priceLists) {
			for (let total = 0; total <= 2000; total++) {
				expect(sum(splitByPrice(total, prices))).toBe(total);
			}
		}
	});

	test("stays exact for very large amounts", () => {
		const prices = [900_000_000_001, 1, 3];
		expect(splitByPrice(900_000_000_005, prices)).toEqual(prices);
	});
});
