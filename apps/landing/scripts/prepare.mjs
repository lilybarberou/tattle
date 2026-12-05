// Runs before `next dev` and `next build`. Everything the landing serves is
// served from its own domain, so two things are copied into public/ (both
// ignored by git):
// - the IBM Plex files from @fontsource, at a stable address the page can
//   preload (/fonts/…);
// - Tattle's own widget, built from packages/widget, at /widget.js. Its
//   build goes to a folder of its own, so packages/widget/dist is untouched.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const require = createRequire(join(root, "package.json"));
const pub = join(root, "public");

const FONTS = {
	"ibm-plex-sans": ["latin", "latin-ext"].flatMap((subset) =>
		[400, 500, 600].map((w) => `${subset}-${w}-normal`),
	),
	"ibm-plex-mono": ["latin-400-normal", "latin-500-normal"],
};
mkdirSync(join(pub, "fonts"), { recursive: true });
for (const [family, files] of Object.entries(FONTS)) {
	const dir = dirname(require.resolve(`@fontsource/${family}/package.json`));
	for (const file of files) {
		const name = `${family}-${file}.woff2`;
		copyFileSync(join(dir, "files", name), join(pub, "fonts", name));
	}
}

const widget = join(root, "..", "..", "packages", "widget");
const out = join(root, ".widget");
rmSync(out, { recursive: true, force: true });
execFileSync(
	"pnpm",
	["exec", "vite", "build", "--outDir", out, "--logLevel", "warn"],
	{
		cwd: widget,
		stdio: "inherit",
	},
);
copyFileSync(join(out, "widget.iife.js"), join(pub, "widget.js"));
rmSync(out, { recursive: true, force: true });
console.log("fonts and widget.js copied to public/");
