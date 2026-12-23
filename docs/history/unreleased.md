# Unreleased

## Interface

- Refresh the visual design with neutral panel colors, a single accent color,
  and crisper system typography.
- Show initials on vivid gradient tiles, using one letter for single-word names.
- Reveal a small open arrow on home cards on hover or keyboard focus.
- Refine the All apps tiles, Settings groups, form fields, switches, and toast.
- Press Space to open All apps with the search box focused. The first match is
  highlighted; arrow keys move the highlight and Enter opens it.
- Customize the page title, page icon, and a custom background image from
  **Settings → Customize Harbor**. They are stored on the NAS in `site.json`;
  each device picks the new **Custom** background choice.

## Development

- Write the browser script in strict TypeScript. Building from source now needs
  Node.js 24 and npm; the container image and runtime are unchanged.
- Split the agent guide into a short root guide and area guides for the server,
  browser, and documentation.
- Enforce source and dependency rules with `make source-check`, and check heading
  anchors in `make docs-check`.
