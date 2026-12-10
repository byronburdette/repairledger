import type { ReactNode } from "react";
import { useWatch } from "react-hook-form";
import { formatCents, parseDollars } from "@convex/lib/money";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PurchaseFormReturn } from "./purchase-schema";

type SaveBarProps = {
	control: PurchaseFormReturn["control"];
	isSubmitting: boolean;
	children: ReactNode;
};

// Stays in view while scrolling, showing how much of the purchase cost hasn't
// been given to an item yet. Saving is blocked until that's exactly $0.
export function SaveBar({ control, isSubmitting, children }: SaveBarProps) {
	const [costText, isConsumable, groups] = useWatch({
		control,
		name: ["cost", "isConsumable", "groups"],
	});

	// React pattern: values that can be worked out from others are calculated
	// on each render, not stored, so they can never be out of date.
	const cost = parseDollars(costText);
	const assigned = groups.reduce(
		(sum, group) => sum + (parseDollars(group.cost) ?? 0),
		0,
	);
	const remaining = isConsumable ? 0 : (cost ?? 0) - assigned;

	return (
		<div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-3 rounded-xl border bg-card p-3 shadow-lg md:bottom-4">
			{/* aria-live makes screen readers announce the new amount. */}
			<p aria-live="polite" className="min-w-0 text-sm">
				{!isConsumable && (
					<>
						<span className="text-muted-foreground">
							{remaining < 0 ? "Over by" : "Remaining"}
						</span>{" "}
						<span
							className={cn(
								"font-semibold tabular-nums",
								remaining < 0 && "text-destructive",
							)}
						>
							{formatCents(Math.abs(remaining))}
						</span>
					</>
				)}
			</p>
			<div className="flex shrink-0 gap-2">
				{children}
				<Button
					type="submit"
					size="lg"
					disabled={remaining !== 0 || isSubmitting}
				>
					{isSubmitting ? "Saving…" : "Save purchase"}
				</Button>
			</div>
		</div>
	);
}
