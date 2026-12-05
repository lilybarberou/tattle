import type { Metadata } from "next";
import { Document } from "@/components/document";
import { NOT_FOUND, NotFound } from "@/components/not-found";
import { FrenchTitle } from "@/components/page-title";
import { THEME_SCRIPT } from "@/lib/theme-script";

/**
 * One page not found for the whole site, served as 404.html. It holds both
 * languages and shows the one of the address: /fr/… in French, the rest in
 * English, chosen before the first paint.
 */
export const metadata: Metadata = {
	title: NOT_FOUND.en.page,
	robots: { index: false },
};

const PICK_LANGUAGE = `(function(){if(/^\\/fr(\\/|$)/.test(location.pathname))document.documentElement.lang="fr"})();`;

export default function GlobalNotFound() {
	return (
		<Document
			lang="en"
			head={`document.documentElement.classList.add('js');${THEME_SCRIPT}${PICK_LANGUAGE}`}
		>
			<NotFound lang="en" />
			<NotFound lang="fr" />
			<FrenchTitle title={NOT_FOUND.fr.page} />
		</Document>
	);
}
