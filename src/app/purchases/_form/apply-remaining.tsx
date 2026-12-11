import { useWatch } from "react-hook-form";
import { centsToInput, formatCents, parseDollars } from "@convex/lib/money";
import { Button } from "@/components/ui/button";
import type { PurchaseFormReturn } from "./purchase-schema";
import { useRemaining } from "./use-remaining";

type ApplyRemainingProps = {
	form: PurchaseFormReturn;
	name: `items.${number}.cost` | `groups.${number}.cost`;
};

// When item costs don't add up to the purchase cost, this button puts the
// whole difference on one item. Nothing is rebalanced unless it's clicked.
export function ApplyRemaining({ form, name }: ApplyRemainingProps) {
	const { remaining, isComplete } = useRemaining(form.control);
	const cost = parseDollars(useWatch({ control: form.control, name }));
	if (remaining === 0 || !isComplete || cost === null) return null;

	const newCost = cost + remaining;
	return (
		<Button
			type="button"
			variant="outline"
			// An item's cost can't go below $0.
			disabled={newCost < 0}
			onClick={() => {
				form.setValue(name, centsToInput(newCost), {
					shouldDirty: true,
					shouldValidate: true,
				});
				// The button disappears, so keep keyboard users in place.
				form.setFocus(name);
			}}
		>
			{remaining > 0 ? "Add" : "Take off"}{" "}
			{formatCents(Math.abs(remaining))}
		</Button>
	);
}
