import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppNav } from "@/components/app-nav";
import { ConnectionNotice } from "@/components/connection-notice";
import { ServiceWorker } from "@/components/service-worker";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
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
	// Each page sets its own title, which replaces the %s.
	title: { template: "%s · Repair Ledger", default: "Repair Ledger" },
	description: "Expenses, inventory and profit for a tech repair business",
	// For iPhones and iPads, which read these instead of the manifest.
	appleWebApp: { capable: true, title: "Repair Ledger" },
};

export const viewport: Viewport = {
	// Lets the bottom bar's background extend under a phone's home indicator.
	viewportFit: "cover",
	// The installed app's title bar follows the system's light or dark mode.
	// (The in-app theme switch can't change it, because this is set in HTML
	// before the page knows which theme was chosen.)
	themeColor: [
		{ media: "(prefers-color-scheme: light)", color: "#ffffff" },
		{ media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
	],
};

// Next.js wraps every page in this layout. It's a "server component" (the
// default), which runs on the server and sends finished HTML to the browser.
// Moving between pages swaps only `children`; the navigation stays in place.
export default function RootLayout({ children }: LayoutProps<"/">) {
	return (
		<html
			lang="en"
			// The theme class is added before React starts, so React is told
			// to expect <html> to differ from what the server sent.
			suppressHydrationWarning
			className={`${geistSans.variable} ${geistMono.variable} h-full scroll-pb-40 antialiased`}
		>
			<body className="min-h-full md:flex">
				<ThemeProvider>
					<ConvexClientProvider>
						<AppNav />
						{/* Bottom padding keeps content clear of the phone bar. */}
						<main className="min-w-0 flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-8 md:py-8">
							<div className="mx-auto max-w-5xl">
								<ConnectionNotice />
								{children}
							</div>
						</main>
					</ConvexClientProvider>
					<Toaster position="top-center" />
					<ServiceWorker />
				</ThemeProvider>
			</body>
		</html>
	);
}
