import type { ReactNode } from "react";

// A titled block on the dashboard, with an optional summary on the right.
export function Section({
	title,
	summary,
	children,
}: {
	title: string;
	summary?: ReactNode;
	children: ReactNode;
}) {
	return (
		<section aria-label={title}>
			<div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 px-1">
				<h2 className="text-lg font-semibold">{title}</h2>
				{summary && (
					<p className="text-sm text-muted-foreground">{summary}</p>
				)}
			</div>
			{children}
		</section>
	);
}
