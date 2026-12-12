import { expect, test } from "vitest";
import { money, toCsv } from "./csv";

test("toCsv quotes, escapes and formats money", () => {
	expect(
		toCsv(
			["Title", "Cost"],
			[
				["Lot, with comma", money(1250)],
				['Says "hi"', money(-5)],
				["Two\nlines", undefined],
				["Plain", money(100000)],
			],
		),
	).toBe(
		'Title,Cost\r\n"Lot, with comma",12.50\r\n"Says ""hi""",-0.05\r\n"Two\nlines",\r\nPlain,1000.00\r\n',
	);
});

test("toCsv keeps formulas from running", () => {
	expect(toCsv(["A"], [["=cmd()"], ["+1"], ["-2"], ["@x"], ["ok=1"]])).toBe(
		"A\r\n'=cmd()\r\n'+1\r\n'-2\r\n'@x\r\nok=1\r\n",
	);
});
