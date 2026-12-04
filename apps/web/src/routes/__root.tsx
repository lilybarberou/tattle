import type { QueryClient } from "@tanstack/react-query";
import {
	createRootRouteWithContext,
	HeadContent,
	Scripts,
	useMatches,
} from "@tanstack/react-router";
import { Toaster } from "#/components/ui/sonner";
import { TooltipProvider } from "#/components/ui/tooltip";
import { messages } from "#/i18n";
import { I18nProvider } from "#/i18n/react";
import { pageLocale } from "#/i18n/route";
import { THEME_COLORS, THEME_SCRIPT } from "#/lib/theme";
import { getLocaleFn } from "#/server/fns";
import appCss from "../styles.css?url";

interface RouterContext {
	queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
	// The page's languages: the signed-in person's choice, else the visitor's
	// (the selector's cookie, Accept-Language). Loaded once; changing a
	// choice invalidates the router. The portal's language is its address's.
	loader: () => getLocaleFn(),
	staleTime: Number.POSITIVE_INFINITY,
	preloadStaleTime: Number.POSITIVE_INFINITY,
	head: ({ matches }) => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ title: "Tattle" },
			{
				name: "description",
				content: messages(pageLocale(matches)).common.tagline,
			},
		],
		links: [
			{ rel: "stylesheet", href: appCss },
			{ rel: "icon", href: "/favicon.ico", sizes: "32x32" },
			{ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
			{ rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
			{ rel: "manifest", href: "/site.webmanifest" },
		],
	}),
	shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
	const locale = useMatches({ select: (matches) => pageLocale(matches) });
	return (
		// data-theme is set by THEME_SCRIPT before React runs: not a mismatch.
		<html lang={locale} suppressHydrationWarning>
			<head>
				<HeadContent />
				{/* Tints the browser chrome to match the app frame (--ground). Written
				    here: HeadContent keeps one meta per name, so it dropped the light one.
				    A chosen theme rewrites both. */}
				<meta
					name="theme-color"
					media="(prefers-color-scheme: light)"
					content={THEME_COLORS.light}
					suppressHydrationWarning
				/>
				<meta
					name="theme-color"
					media="(prefers-color-scheme: dark)"
					content={THEME_COLORS.dark}
					suppressHydrationWarning
				/>
				{/* The chosen theme, before the first paint: no white flash at night. */}
				<script
					// biome-ignore lint/security/noDangerouslySetInnerHtml: a constant of ours
					dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
				/>
			</head>
			<body>
				<I18nProvider locale={locale}>
					<TooltipProvider>{children}</TooltipProvider>
				</I18nProvider>
				<Toaster />
				<Scripts />
			</body>
		</html>
	);
}
