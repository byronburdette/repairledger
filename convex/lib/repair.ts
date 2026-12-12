/** What a repair has cost so far: its device plus the parts used. */
export function repairCost(
	device: { cost: number },
	parts: { cost: number }[],
): number {
	return parts.reduce((sum, part) => sum + part.cost, device.cost);
}

/** What a repair made: its sale price, less its share of fees and shipping
 * and what the device and parts cost. Never stored. */
export function repairProfit(price: number, share: number, cost: number) {
	return price - share - cost;
}
