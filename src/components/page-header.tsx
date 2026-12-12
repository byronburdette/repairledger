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
		<header className="mb-6 flex min-h-9 flex-wrap items-center justify-between gap-2 sm:gap-4">
			<h1 className="min-w-0 flex-1 basis-28 text-xl font-semibold tracking-tight wrap-anywhere min-[360px]:text-2xl">
				{title}
			</h1>
			<div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
				{actions}
				{/* On larger screens the switch is in the sidebar. */}
				<div className="md:hidden">
					<ThemeSwitch />
				</div>
			</div>
		</header>
	);
}
