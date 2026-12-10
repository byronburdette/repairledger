import type { ReactNode } from "react";

type PageHeaderProps = {
	title: string;
	// Buttons shown beside the title, such as "Add purchase".
	actions?: ReactNode;
};

// React pattern: "props" are a component's inputs, like function arguments.
export function PageHeader({ title, actions }: PageHeaderProps) {
	return (
		<header className="mb-6 flex min-h-9 items-center justify-between gap-4">
			<h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
			{actions}
		</header>
	);
}
