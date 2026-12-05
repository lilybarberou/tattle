import type { ReactNode } from "react";
import { Document, siteMetadata } from "@/components/document";

export { viewport } from "@/components/document";
export const metadata = siteMetadata("en");

export default function EnglishLayout({ children }: { children: ReactNode }) {
	return <Document lang="en">{children}</Document>;
}
