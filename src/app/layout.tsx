import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ConvexClientProvider } from "./convex-client-provider";
import "./globals.css";

const geistSans = Geist({
	variable: "--font-sans",
	subsets: ["latin"],
});

const geistMono = Geist_Mono({
	variable: "--font-geist-mono",
	subsets: ["latin"],
});

export const metadata: Metadata = {
	title: "Repair Ledger",
	description: "Expenses, inventory and profit for a tech repair business",
};

// Next.js wraps every page in this layout. It's a "server component" (the
// default), which runs on the server and sends finished HTML to the browser.
export default function RootLayout({ children }: LayoutProps<"/">) {
	return (
		<html
			lang="en"
			className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
		>
			<body className="flex min-h-full flex-col">
				<ConvexClientProvider>{children}</ConvexClientProvider>
			</body>
		</html>
	);
}
