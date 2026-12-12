// Axis helpers for charts of money in cents.

// Axis ticks in whole dollars, shortened once they reach $10,000.
export function axisDollars(cents: number) {
	const dollars = cents / 100;
	if (Math.abs(dollars) >= 10_000) {
		return `${dollars < 0 ? "−" : ""}$${Math.round(Math.abs(dollars) / 1000)}K`;
	}
	return `${dollars < 0 ? "−" : ""}$${Math.abs(Math.round(dollars)).toLocaleString("en-US")}`;
}

/**
 * Round tick values, in cents, that cover the data and zero: steps of 1, 2,
 * 2.5 or 5 times a power of ten dollars, about four of them.
 */
export function niceTicks(values: number[]): number[] {
	const low = Math.min(0, ...values);
	const high = Math.max(0, ...values);
	const rough = Math.max((high - low) / 4, 100); // at least $1 apart
	const power = 10 ** Math.floor(Math.log10(rough));
	const step =
		[1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ??
		10 * power;
	const ticks: number[] = [];
	for (
		let tick = Math.floor(low / step) * step;
		tick <= Math.ceil(high / step) * step;
		tick += step
	) {
		ticks.push(tick);
	}
	return ticks;
}
