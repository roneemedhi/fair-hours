# Changelog

All notable changes to Fair Hours are recorded here.

## 1.1.0, 2026-12-31 (prepared, not deployed)

- Light theme added alongside the original dark design, same layout, with pre-paint external theme.js, saved choice over prefers-color-scheme, WCAG AA text and 48px controls in both themes, no overlap or horizontal overflow from 320px to 2560px.
- Numeric inputs and stored values are clamped to 0 to 1,000,000 before use, never NaN or Infinity.
- New CSP, edge-case and theme-contrast tests.

## 1.0.0, 2026-12-29

- First local build, awaiting approval before any public deployment.
- 18 preset cities with IANA time zones and DST-correct local times.
- Pain scoring per city, top 5 ranked slots, and a greedy 4-week fair rotation with cumulative pain.
- Copy rotation summary, week 1 .ics download and rotation .txt download.
- Dark orbital design, responsive, reduced-motion support, local storage persistence with sanitisation.
- Enquiry-only call to action, no payments.
