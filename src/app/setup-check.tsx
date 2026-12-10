// "use client" makes this a client component: it also runs in the browser, so
// it can respond to clicks and receive live data.
"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";

// Temporary: shows that the app and database are connected. Step 3 replaces
// this page and step 4 removes its table.
export function SetupCheck() {
	// React pattern: functions starting with "use" are "hooks". They connect a
	// component to something that changes. When this query's result changes,
	// React runs SetupCheck again and updates the page.
	const clickCount = useQuery(api.setupCheck.get);
	const increment = useMutation(api.setupCheck.increment);

	// The result is undefined until the first answer arrives.
	const isLoading = clickCount === undefined;

	return (
		<Card className="w-full max-w-sm">
			<CardHeader>
				<CardTitle>Repair Ledger</CardTitle>
				<CardDescription>
					{isLoading
						? "Connecting to the database…"
						: "Connected to the local database."}
				</CardDescription>
			</CardHeader>
			<CardContent className="flex items-center justify-between">
				<p>
					Saved clicks:{" "}
					<span className="font-semibold tabular-nums">
						{clickCount ?? "–"}
					</span>
				</p>
				<Button disabled={isLoading} onClick={() => increment()}>
					Add one
				</Button>
			</CardContent>
		</Card>
	);
}
