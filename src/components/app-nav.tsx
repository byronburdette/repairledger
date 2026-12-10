"use client";

import {
	LayoutDashboard,
	Package,
	Receipt,
	Tag,
	Wrench,
	type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeSwitch } from "@/components/theme-switch";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon };

const navItems: NavItem[] = [
	{ href: "/", label: "Dashboard", icon: LayoutDashboard },
	{ href: "/purchases", label: "Purchases", icon: Receipt },
	{ href: "/inventory", label: "Inventory", icon: Package },
	{ href: "/repairs", label: "Repairs", icon: Wrench },
	{ href: "/sales", label: "Sales", icon: Tag },
];

// Detail pages such as /repairs/123 keep their section highlighted.
function isActive(href: string, pathname: string) {
	return (
		pathname === href || (href !== "/" && pathname.startsWith(`${href}/`))
	);
}

// One list of links, styled as a bottom bar on phones and a sidebar from the
// `md` breakpoint (768px) up. Tailwind classes apply to every size unless they
// have a prefix like `md:`, so the phone layout comes first.
export function AppNav() {
	// A hook: this component re-renders whenever the URL path changes.
	const pathname = usePathname();

	return (
		<nav
			aria-label="Main"
			className="fixed inset-x-0 bottom-0 z-40 border-t bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground md:sticky md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:flex-col md:border-t-0 md:border-r md:p-3"
		>
			<p className="hidden px-3 pt-2 pb-5 text-base font-semibold md:block">
				Repair Ledger
			</p>
			<ul className="grid grid-cols-5 md:flex md:flex-col md:gap-1">
				{/* React pattern: turn an array into elements with map(). Each
				    one needs a unique `key` so React can track it. */}
				{navItems.map(({ href, label, icon: Icon }) => {
					const active = isActive(href, pathname);
					return (
						<li key={href}>
							<Link
								href={href}
								aria-current={active ? "page" : undefined}
								className={cn(
									"flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset md:h-10 md:flex-row md:justify-start md:gap-3 md:rounded-lg md:px-3 md:text-sm md:hover:bg-sidebar-accent",
									active &&
										"text-primary hover:text-primary md:bg-sidebar-accent",
								)}
							>
								<Icon
									aria-hidden
									className="size-5 md:size-4"
								/>
								{label}
							</Link>
						</li>
					);
				})}
			</ul>
			<div className="mt-auto hidden md:block">
				<ThemeSwitch />
			</div>
		</nav>
	);
}
