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


## Operations interaction pass (2026-12-27)

The versioned operations.css and operations.js are applied to all 15 HTML surfaces. One named cascade layer owns responsive and density presentation, while the earlier shared tokens, component styles, and legacy functional styles remain intact. Preserve inline display rules used by auth, service categories, booking statuses, permissions, and table/card state.

- Touch layouts (up to 900 px or coarse pointer) provide 44 px minimum targets for contact, copy, order, photo and schedule editing controls without un-hiding unavailable actions.
- Booking desktop results use a flexible two-column composer; archive mode remains a separate full-width view. Long booking text and scrollable tables remain readable.
- The existing display density selection is stored locally, recovers from blocked storage, and follows viewport changes in auto mode.
- Form labels, keyboard focus, and independently scrollable table regions improve accessibility. The preview menu starts closed on desktop and mobile and supports Escape.
- Schedule cues use Viet Nam's calendar day for display only. Staff roles, scheduling computation, booking data, message generation, exports, and production API calls are unchanged.

The UI workflow tests 16 routes (including the Nhận đơn tab) at 375, 430, 768, 1024 and 1440 px. It compares isolated layout against the legacy style, exercises fake booking rows, visibility, touch targets, density persistence, schedule colors, account tabs and the preview menu. The test server runs only the display module and demo preview script, blocks external requests, and never performs live operations. Existing overflow is reported for review, and new overflow is rejected. Physical device/Safari and authenticated end-to-end validation are separate checks.
