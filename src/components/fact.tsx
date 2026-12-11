import type { ReactNode } from "react";

// A labelled value. Goes inside a <dl>, HTML's list of labels and values.
export function Fact({
	label,
	children,
}: {
	label: string;
	children: ReactNode;
}) {
	return (
		<div className="min-w-0">
			<dt className="text-sm text-muted-foreground">{label}</dt>
			<dd className="mt-0.5 text-base wrap-anywhere">{children}</dd>
		</div>
	);
}
