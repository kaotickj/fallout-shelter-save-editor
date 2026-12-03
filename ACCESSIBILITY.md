# Accessibility statement

Our engineering target is [WCAG 2.2 Level AA](https://www.w3.org/TR/WCAG22/). This is not a claim of verified conformance or legal ADA certification.

The web editor includes keyboard-operable file buttons, a skip link, labeled fields, focus indicators and status announcements. The terminal remains green-on-dark; reduced-motion, higher-contrast and forced-color preferences are supported by the added styles. JavaScript is required. Legacy AngularJS, Bootstrap and the custom color picker, all save-dependent states, browser zoom and full screen-reader interoperability still require manual assessment. Native wrappers require separate evaluation.

The Pip-Boy presentation also offers amber and ice-white display colors, a visible CRT-effects toggle and adjustable interface sound volume. Interface sounds are off on a first visit and start only after a user gesture when enabled; they are brief effects without loops. Reduced-motion and higher-contrast system settings suppress decorative screen sweeps and scanlines; forced-color mode removes the illustrations. Decorative art is excluded from the accessibility tree. All new controls remain keyboard operable, with state announcements and persistent preferences when storage is available.

The optional online Radio tab provides a labeled station selector, Play/Stop toggle and independent volume slider. Radio starts only after an explicit user action, never automatically on page load. Connection, playback and error states have text status messages. The decorative receiver graphic is hidden from assistive technology, and its sweep respects reduced motion, increased contrast and the CRT-effects toggle. Live station audio does not provide captions or transcripts through this player.

Report barriers via [GitHub Issues](https://github.com/kaotickj/fallout-shelter-save-editor/issues/new), including the affected screen, browser, assistive technology and reproduction steps. Do not attach private save files to public issues.

Automated axe-core checks cover sampled states only. Manually verify keyboard-only operation, focus order, contrast, 200% text enlargement, 400% zoom/reflow and screen-reader announcements with NVDA, VoiceOver or Orca.

References: [DOJ ADA web guidance](https://www.ada.gov/resources/web-guidance/), [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
