import { OG_SIZE, ogAlt, ogImage } from "@/components/og-image";

export const dynamic = "force-static";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = ogAlt("fr");

export default function Image() {
	return ogImage("fr");
}
