import { useWatch } from "react-hook-form";
import { parseDollars } from "@convex/lib/money";
import { costShares } from "@convex/lib/sale";
import type { SaleFormReturn } from "./sale-schema";

// The sale's totals, worked out from the inputs on each render. Fees and
// shipping are shared across lines by price, as on the dashboard later.
export function useSaleTotals(control: SaleFormReturn["control"]) {
	const [feesText, shippingText, lines] = useWatch({
		control,
		name: ["fees", "shippingCost", "lines"],
	});
	const fees = parseDollars(feesText || "0");
	const shippingCost = parseDollars(shippingText || "0");
	const prices = lines.map((line) => parseDollars(line.price));
	const total = prices.reduce<number>((sum, price) => sum + (price ?? 0), 0);

	// Shares only make sense once every amount is filled in.
	const isComplete =
		fees !== null && shippingCost !== null && !prices.includes(null);
	return {
		total,
		net: total - (fees ?? 0) - (shippingCost ?? 0),
		shares: isComplete
			? costShares({ fees, shippingCost }, prices as number[])
			: undefined,
	};
}
