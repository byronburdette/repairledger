import type { ReactNode } from "react";

// Shown in place of a list that has nothing in it yet.
export function EmptyState({ children }: { children: ReactNode }) {
	return (
		<div className="rounded-xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
			{children}
		</div>
	);
}
