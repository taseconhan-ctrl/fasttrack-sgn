# SGN Operations visual migration

Scope: all 15 HTML files (QFB and preview included). Existing element IDs, links, scripts, API integrations, business rules, exports and permissions are preserved. QFB's seasonal greeting is replaced with year-round instruction; the preview title is updated.

- tokens.css: shared aviation palette and existing licensed Inter fonts
- base.css: shell, typography, keyboard focus
- components.css: form controls, tables and panels
- pages/operations.css and pages/tools.css: scoped page layout
- responsive.css and themes.css: touch sizing and existing dark mode
- sgn-operations.css: versioned import entry

Legacy CSS remains in place because it encodes visibility, interaction and operational states. The named cascade layer overrides only selected presentation properties. Do not remove legacy rules without checking relevant interactive states.

Run node scripts/check-inline-js.mjs and node scripts/test-feature-activity.mjs for existing tests. After installing Playwright and Chromium, run node scripts/test-operations-ui.mjs for browser smoke tests on six viewport widths. The fixtures do not authenticate, load real booking data, call production APIs or carry out live actions. Authenticated end-to-end workflows and physical Safari devices require separate QA.
