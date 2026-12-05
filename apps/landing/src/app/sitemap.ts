import type { MetadataRoute } from "next";
import { HOME, SITE } from "@/i18n";

export const dynamic = "force-static";

/** The home page in both languages, each pointing at the other. */
export default function sitemap(): MetadataRoute.Sitemap {
	const languages = { en: `${SITE}${HOME.en}`, fr: `${SITE}${HOME.fr}` };
	return [
		{ url: languages.en, alternates: { languages } },
		{ url: languages.fr, alternates: { languages } },
	];
}
