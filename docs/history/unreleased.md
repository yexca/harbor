# Unreleased

## Interface

- Refresh the visual design with neutral panel colors, a single accent color,
  and crisper system typography.
- Show initials on vivid gradient tiles, using one letter for single-word names.
- Reveal a small open arrow on home cards on hover or keyboard focus.
- Show only the icon and name on home cards, on darker glass that keeps names
  legible over bright backgrounds. Descriptions and addresses move to the tooltip.
- Place the All apps launcher after the cards, so it never covers them.
- Open All apps as a plain launcher. **Edit** reveals addresses, home selection,
  editing, and the add tile; **Settings → Manage apps** opens it directly.
- Start typing on home, or press Space, to search All apps. The first match is
  highlighted; arrow keys move the highlight and Enter opens it.
- Focus the search box however All apps opens, except on touch devices, and keep
  it in place while results change.
- Close All apps after opening an app with a click, as Enter does.
- Keep the browser's link menu when right-clicking a home card.
- Return from the service editor to the same search and scroll position.
- Refine the Settings groups, form fields, switches, and toast, and shorten
  Settings to its controls.
- Customize the page title, page icon, and a custom background image from
  **Settings → Customize Harbor**. They are stored on the NAS in `site.json`;
  each device picks the new **Custom** background choice, which uploads an image
  directly when none exists.

## Development

- Write the browser script in strict TypeScript. Building from source now needs
  Node.js 24 and npm; the container image and runtime are unchanged.
- Split the agent guide into a short root guide and area guides for the server,
  browser, and documentation.
- Enforce source and dependency rules with `make source-check`, and check heading
  anchors in `make docs-check`.
