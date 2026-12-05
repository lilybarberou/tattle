import { OG_SIZE, ogAlt, ogImage } from "@/components/og-image";

export const dynamic = "force-static";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = ogAlt("en");

export default function Image() {
	return ogImage("en");
}
