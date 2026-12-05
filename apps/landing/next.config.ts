import type { NextConfig } from "next";

// A static site: `next build` writes plain HTML, CSS and JS to out/, which any
// static host (or the Tattle server's own reverse proxy) can serve.
const config: NextConfig = {
	output: "export",
	images: { unoptimized: true },
	trailingSlash: true,
	// One page not found for both languages (src/app/global-not-found.tsx):
	// each language has its own root layout.
	experimental: {
		globalNotFound: true,
		// The stylesheet (about 9 KB compressed) goes inside the page: the
		// first paint does not wait for a second request.
		inlineCss: true,
	},
	// `next dev` behind a local HTTPS proxy (Localify) on *.localify domains.
	allowedDevOrigins: ["*.localify", "*.tattle.localify"],
};

export default config;
