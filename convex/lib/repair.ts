/** What a repair has cost so far: its device plus the parts used. */
export function repairCost(
	device: { cost: number },
	parts: { cost: number }[],
): number {
	return parts.reduce((sum, part) => sum + part.cost, device.cost);
}
