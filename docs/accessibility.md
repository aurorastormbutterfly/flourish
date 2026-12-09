# Accessibility Approach

For an app designed around chronic migraines, chronic pain, and neurodivergent conditions, accessibility is not a finishing touch. Someone using Flourish may be logging during a migraine with light sensitivity (photophobia), nausea, reduced fine motor control, or severe brain fog. If a screen flashes bright white on reload, demands twenty form fields at once, or hides tiny buttons without clear focus states, the app fails at the exact moment the user needs it most.

Flourish targets WCAG 2.2 AA and AAA standards across visual contrast, keyboard navigation, screen-reader semantics, motion sensitivity, and low cognitive load.

## Low-Glare Colour Palettes and Theme Handling

All styling uses dedicated SCSS Modules paired with semantic CSS custom properties defined in `frontend/src/styles/_tokens.scss` and `frontend/src/styles/globals.scss`.

- The light theme uses a warm off-white page background (`#f6f5f0`) and soft paper surface (`#fcfbf8`) with deep charcoal-forest text (`#17211c`) rather than stark pure white and pure black, keeping contrast at AAA levels while reducing harsh glare.
- The dark theme uses a low-glare charcoal-sage background (`#131816`) and elevated surface (`#1b221f`) with soft off-white text (`#edf2ee`) and muted sage accents (`#7ecba4`), avoiding high-glare neon colours.
- Out of the box, Flourish respects the operating system's `prefers-color-scheme` preference. Users can override it at any time via the theme toggle inside the header Settings menu (`aria-pressed` state, compact Sun and Moon iconography).
- The chosen theme is stored in the `flourish_theme` cookie and read on the server in `frontend/src/app/layout.tsx` before HTML is sent to the browser, so reloading or navigating in dark mode never flashes a bright white screen.
- Status surfaces (ok, warning, error) always combine distinct background and foreground contrast pairs with explicit text labels so meaning is never conveyed by colour alone.

## Low Cognitive Load and Flexible Input

Visual compliance is only half the picture when someone is unwell or overloaded. Several product and UI patterns exist specifically to reduce effort:

- Progressive disclosure on `/checkin`: the check-in page opens cleanly with a single Quick update note area and five optional one-tap section chips (`Symptoms`, `Sleep`, `Movement & hydration`, `Meals`, `Day & cycle`), so users only open the sections they have energy for right now.
- Same-day merging lets someone log one single item (such as sleep hours in the morning or a meal at lunchtime) without being forced to complete head status or an entire daily diary in one go.
- Continuous voice dictation (`frontend/src/lib/useSpeechDictation.ts`, configured for `en-GB`) lets users speak a quick update hands-free without staring at the screen, with spoken stop phrases (`"stop dictating"`, `"end note"`) trimmed automatically from the transcript.
- Focused review modal (`<ExtractionReviewDialog />`): after AI extraction, the review dialog displays only the fields detected in that specific note rather than asking the user to scroll through every possible field in the form.

## Keyboard Navigation, Focus States, and Touch Targets

- A skip-to-main-content link (`.skipLink`) sits at the top of every page and slides into view when focused by keyboard users, jumping straight past navigation into `<main>`.
- Every interactive control shares the `@mixin focus-ring` style (`3px solid` high-contrast focus ring with a `3px` offset via `:focus-visible`) so keyboard location is unmistakable in both light and dark modes.
- Minimum touch target size is standardised at `44px` (`$touch-target-min: 2.75rem`) across buttons, navigation links, toggle chips, and icon controls.
- Page structure uses semantic HTML landmarks (`<header>`, `<nav aria-label=...>`, `<main>`, ordered headings), with `aria-current="page"` marking the active route in navigation bars and the sidebar.
- Modal dialogs (`<ConfirmDialog />`, used for conflict resolution, duplicate-meal checks, and extraction review) render with `role="dialog"`, `aria-modal="true"`, and `aria-labelledby`. Focus moves into the dialog once on mount (using a ref for the cancel callback so typing inside child inputs never steals focus) and pressing `Escape` or clicking the backdrop dismisses it cleanly.
- The header Settings menu (`<AppHeader />`) exposes `aria-label="Settings"`, `aria-expanded`, and `aria-controls` on its trigger button, closing on `Escape` or clicking outside the popover.

## Screen Readers and Motion Sensitivity

- Every form field has a programmatically associated `<label>` (`htmlFor` / `id`, with explicit `idPrefix` support when the same config fields render inside the review modal so IDs never collide on the page).
- Decorative SVG graphics (`<FlourishLogo />`, settings cog icon, microphone icon, Google icon) are marked `aria-hidden="true"`, while icon-only buttons carry explicit `aria-label` descriptions.
- Validation and server errors render inside `role="alert"` regions so assistive technologies announce them immediately, and async submit or sign-out buttons set `aria-busy` while in flight.
- A global `@media (prefers-reduced-motion: reduce)` rule in `globals.scss` disables CSS animations, transitions, and smooth scrolling for users who experience motion sensitivity or vestibular migraine triggers.

## Planned Accessibility Enhancements

As Flourish grows from proof of concept towards MVP and pattern visualisations, the following accessibility improvements are planned:

- Adding automated accessibility audits (`@axe-core/playwright` and `vitest-axe`) into CI alongside regular manual keyboard-only and screen-reader testing.
- Adding full `Tab` / `Shift+Tab` focus trapping inside `<ConfirmDialog />` and restoring keyboard focus back to the triggering element whenever a dialog or Settings popover closes.
- Designing upcoming Dashboard Overview RAG (red, amber, green) risk indicators and trend timelines so every chart pairs colour with clear text labels, non-colour visual markers, keyboard navigation, and accessible summary tables for screen readers.
