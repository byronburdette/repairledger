"use client";

import { RotateCw } from "lucide-react";
import { useEffect } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

// Next.js shows this in place of a page that crashed, inside the layout, so
// the navigation still works. React pattern: it's an "error boundary", which
// catches errors thrown while rendering the components inside it. Errors from
// Convex queries count too, because `useQuery` throws them during rendering.
export default function PageError({
	error,
	retry,
}: {
	error: unknown;
	retry: () => void;
}) {
	useEffect(() => {
		console.error(error);
	}, [error]);

	const message = error instanceof Error ? error.message : String(error);

	return (
		<>
			<PageHeader title="Something went wrong" />
			<EmptyState>
				<p>This page couldn&apos;t be shown. Nothing was changed.</p>
				<p className="mx-auto mt-2 max-w-prose font-mono text-xs wrap-anywhere">
					{message}
				</p>
				<Button variant="outline" className="mt-6" onClick={retry}>
					<RotateCw />
					Try again
				</Button>
			</EmptyState>
		</>
	);
}
