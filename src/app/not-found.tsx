import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { TextLink } from "@/components/text-link";

export const metadata: Metadata = { title: "Page not found" };

// Next.js shows this for any address that isn't a page, inside the layout,
// so the navigation stays available.
export default function NotFound() {
	return (
		<>
			<PageHeader title="Page not found" />
			<EmptyState>
				There&apos;s no page at this address. Go to the{" "}
				<TextLink href="/">dashboard</TextLink>.
			</EmptyState>
		</>
	);
}
