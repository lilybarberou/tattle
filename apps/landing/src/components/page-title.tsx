"use client";

import { useEffect } from "react";

/** The page not found's title in French, once the page knows its language. */
export function FrenchTitle({ title }: { title: string }) {
	useEffect(() => {
		if (document.documentElement.lang === "fr") document.title = title;
	}, [title]);
	return null;
}
