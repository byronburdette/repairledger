import Link from "next/link";
import type { ReactNode } from "react";

// A link inside other text.
export function TextLink({
	href,
	children,
}: {
	href: string;
	children: ReactNode;
}) {
	return (
		<Link
			href={href}
			className="rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			{children}
		</Link>
	);
}
