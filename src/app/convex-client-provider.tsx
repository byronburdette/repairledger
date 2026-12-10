"use client";

import { ConvexProvider, ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";

// Created once, outside the component, because React re-runs component
// functions often and we want a single database connection.
const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

// React pattern: a "provider" wraps the app and makes something available to
// every component inside it, without passing it down through each one's props.
// `children` is whatever is placed between this component's opening and
// closing tags.
export function ConvexClientProvider({ children }: { children: ReactNode }) {
	return <ConvexProvider client={convex}>{children}</ConvexProvider>;
}
