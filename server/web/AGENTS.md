# Browser Agent Guide

The root [`AGENTS.md`](../../AGENTS.md) invariants apply here. Read the
[design contract](../../DESIGN.md) before changing the interface.

## Build

- Edit `app.ts`, never the generated, uncommitted `app.js`. It stays one classic
  script compiled by `tsc`, without a bundler or framework.
- Go embeds the assets, so rebuild and restart to see an edit.

## Interface

- The wallpaper, clock and date, and home service cards are the primary screen.
  Settings stays in the top-right corner, and management belongs in panels.
- All apps opens through a background right-click, the bottom launcher, Settings,
  Space, `/`, or typing. Controls and the final add tile belong to its Edit mode.
  Keep a touch and keyboard alternative to every hover or right-click action.
- Maintain keyboard focus, accessible labels, touch access, responsive layouts,
  and reduced-motion support.

## State and Data

- Appearance preferences (theme, background choice, clock format) belong to
  browser storage. Services, home visibility, and site identity (title, icon,
  custom background image) belong to the NAS store.
- Show service text through `textContent`, and icons only from validated data URIs
  or same-origin paths. Do not relax the content security policy to allow remote
  images, inline scripts, or inline styles.
- Reuse the existing helper for each concern: `api` for requests, `storageGet`
  and `storageSet` for preferences, `$` for page elements, `showError` for a
  failure in a form, and `toast` for a result outside one, marked as `failed` when
  it is an error.
- API and element types are written by hand, and the compiler cannot compare
  them with their source. When the Go JSON or an `index.html` ID changes, update
  `Service`, `Session`, `Site`, or `PageElements` in the same change.

## Which Section To Open

| Change | Section |
| --- | --- |
| The home screen | [Home](../../DESIGN.md#home) |
| A panel, form, or shortcut | [Panels and Actions](../../DESIGN.md#panels-and-actions), then the [user guide](../../docs/user/index.md) |
| Focus, layout, or motion | [Accessibility and Responsiveness](../../DESIGN.md#accessibility-and-responsiveness) |
| Which side owns a value | [State and Failure Boundaries](../../docs/architecture/index.md#state-and-failure-boundaries) |
| What to verify in a browser | [Coverage and Browser Checks](../../docs/development/testing.md#coverage-and-browser-checks) |
| An image or other asset | [Asset provenance](../../ASSETS.md) |
