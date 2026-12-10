import type { ReactNode } from "react";
import { ThemeSwitch } from "@/components/theme-switch";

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
			<div className="flex items-center gap-2">
				{actions}
				{/* On larger screens the switch is in the sidebar. */}
				<div className="md:hidden">
					<ThemeSwitch />
				</div>
			</div>
		</header>
	);
}
