// Money is stored as whole cents, because decimals like 0.1 can't be held
// exactly in a JavaScript number. These functions are used by both the app and
// the database functions, so the two always agree.

// Digits (with or without thousands commas), then up to 2 decimal places.
const dollarsPattern = /^(\d+|\d{1,3}(,\d{3})+)?(\.\d{0,2})?$/;

/**
 * Turns typed dollars such as "12.50" or "$1,200" into cents. Returns null if
 * the text isn't a valid amount, including when it has over 2 decimal places.
 */
export function parseDollars(text: string): number | null {
	const amount = text.trim().replace(/^\$/, "");
	if (!/\d/.test(amount) || !dollarsPattern.test(amount)) return null;

	const cents = Math.round(Number(amount.replaceAll(",", "")) * 100);
	return Number.isSafeInteger(cents) ? cents : null;
}

const dollarFormat = new Intl.NumberFormat("en-US", {
	style: "currency",
	currency: "USD",
});

/** Formats cents for display: 123450 becomes "$1,234.50". */
export function formatCents(cents: number): string {
	return dollarFormat.format(cents / 100);
}

/** Formats cents as plain text for an input: 123450 becomes "1234.50". */
export function centsToInput(cents: number): string {
	assertCents(cents);
	return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

/**
 * Splits cents evenly, giving leftover cents to the first rows:
 * 1000 across 3 is [334, 333, 333].
 */
export function splitEvenly(totalCents: number, count: number): number[] {
	assertCents(totalCents);
	if (!Number.isSafeInteger(count) || count < 1) {
		throw new Error("Count must be a whole number of at least 1");
	}
	const share = Math.floor(totalCents / count);
	const leftover = totalCents % count;
	return Array.from({ length: count }, (_, i) =>
		i < leftover ? share + 1 : share,
	);
}

/**
 * Splits cents in proportion to each line's price, such as a sale's fees. The
 * shares always add up to the total, with leftover cents going to the first
 * lines. A $0 line gets nothing, unless every line is $0: then it's an even
 * split.
 */
export function splitByPrice(totalCents: number, prices: number[]): number[] {
	assertCents(totalCents);
	prices.forEach(assertCents);
	if (prices.length === 0) return [];

	const priceSum = prices.reduce((sum, price) => sum + price, 0);
	if (priceSum === 0) return splitEvenly(totalCents, prices.length);

	// BigInt keeps the multiplication exact however large the amounts are.
	const shares = prices.map((price) =>
		Number((BigInt(totalCents) * BigInt(price)) / BigInt(priceSum)),
	);
	let leftover = totalCents - shares.reduce((sum, share) => sum + share, 0);
	return shares.map((share, i) => {
		if (leftover === 0 || prices[i] === 0) return share;
		leftover -= 1;
		return share + 1;
	});
}

/** Throws unless the value is a whole number of cents, zero or more. */
export function assertCents(value: number): void {
	if (!Number.isSafeInteger(value) || value < 0) {
		throw new Error(`Not a valid amount in cents: ${value}`);
	}
}
