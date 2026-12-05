import type { ReactNode } from "react";
import { Document, siteMetadata } from "@/components/document";

export { viewport } from "@/components/document";
export const metadata = siteMetadata("fr");

export default function FrenchLayout({ children }: { children: ReactNode }) {
	return <Document lang="fr">{children}</Document>;
}
