import { useWatch } from "react-hook-form";
import { parseDollars } from "@convex/lib/money";
import type { PurchaseFormReturn } from "./purchase-schema";

// React pattern: a custom hook is a function that uses other hooks, so several
// components can share the same logic. Its name must start with "use".
//
// The values are calculated on each render, not stored, so they can never be
// out of date.
export function useRemaining(control: PurchaseFormReturn["control"]) {
	const [costText, isConsumable, items, groups] = useWatch({
		control,
		name: ["cost", "isConsumable", "items", "groups"],
	});

	const cost = parseDollars(costText);
	const itemCosts = [...items, ...groups].map((row) =>
		parseDollars(row.cost),
	);
	const assigned = itemCosts.reduce<number>(
		(sum, itemCost) => sum + (itemCost ?? 0),
		0,
	);
	return {
		isConsumable,
		// Cents not given to an item yet, or below 0 if it's too much.
		remaining: isConsumable ? 0 : (cost ?? 0) - assigned,
		// False while an amount is blank or only partly typed.
		isComplete: cost !== null && !itemCosts.includes(null),
	};
}
