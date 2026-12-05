import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AnimatedLogo } from "#/components/animated-logo";
import { Face, StatusBadge } from "#/components/issue-meta";
import { Signal } from "#/components/signal";
import { I18nProvider } from "#/i18n/react";

const render = (node: React.ReactNode, locale: "en" | "fr" = "en") =>
	renderToString(<I18nProvider locale={locale}>{node}</I18nProvider>);

describe("the animated logo", () => {
	it("waits hidden for its arrival, named once for screen readers", () => {
		const html = render(<AnimatedLogo word gesture="arrive" />);
		expect(html).toContain("data-logo-pending");
		expect(html).toContain('aria-label="Tattle"');
		expect(html.match(/data-letter/g)).toHaveLength(6);
	});

	it("is at rest without a gesture, and silent when decorative", () => {
		const html = render(<AnimatedLogo decorative />);
		expect(html).not.toContain("data-logo-pending");
		expect(html).not.toContain("aria-label");
		expect(html).toContain('aria-hidden="true"');
		expect(html).toContain('r="2.4"');
	});
});

describe("statuses", () => {
	it("show their word next to the glyph, read once", () => {
		const html = render(<StatusBadge status="canceled" />, "fr");
		expect(html).toContain("Écarté");
		expect(html).not.toContain('role="img"');
	});
});

describe("faces", () => {
	it("show two initials, or an outline for an anonymous reporter", () => {
		expect(render(<Face name="Marie Lefort" />)).toContain(">ML<");
		const anonymous = render(<Face name="Anonymous" anonymous />);
		expect(anonymous).toContain("border-dashed");
		expect(anonymous).not.toContain(">A<");
	});
});

describe("signals", () => {
	it("are pills with an icon and words, in each language", () => {
		const en = render(<Signal kind="failed" count={2} />);
		expect(en).toContain("2 failed requests");
		expect(en).toContain("<svg");
		expect(render(<Signal kind="duplicate" number={118} />, "fr")).toContain(
			"Doublon de #118 ?",
		);
		expect(render(<Signal kind="regression" release="2.4.1" />)).toContain(
			"Regressed in 2.4.1",
		);
	});

	it("keep their words as the name of a compact icon", () => {
		const html = render(<Signal kind="screenshot" compact />, "fr");
		expect(html).toContain('aria-label="Avec une capture d&#x27;écran"');
	});
});
