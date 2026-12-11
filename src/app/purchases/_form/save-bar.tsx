import type { ReactNode } from "react";
import { formatCents } from "@convex/lib/money";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PurchaseFormReturn } from "./purchase-schema";
import { useRemaining } from "./use-remaining";

type SaveBarProps = {
	control: PurchaseFormReturn["control"];
	isSubmitting: boolean;
	saveLabel: string;
	children: ReactNode;
};

// Stays in view while scrolling, showing how much of the purchase cost hasn't
// been given to an item yet. Saving is blocked until that's exactly $0.
export function SaveBar({
	control,
	isSubmitting,
	saveLabel,
	children,
}: SaveBarProps) {
	const { remaining, isConsumable } = useRemaining(control);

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
					{isSubmitting ? "Saving…" : saveLabel}
				</Button>
			</div>
		</div>
	);
}
