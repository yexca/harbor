# Design Contract

Harbor should feel like a calm personal start page. These rules describe the
current direction and constrain future UI changes.

## Home

- Use a locally packaged full-screen background with enough contrast for text.
- Place a large clock and a quieter English date above a grid of service cards.
- Cards show only an icon and name; the description and host stay in the tooltip.
  Keep generous spacing and a consistent rounded shape.
- Use restrained iOS-inspired glass surfaces, soft borders, and minimal shadows.
  Tint glass over the background dark enough for white text to reach a 4.5:1
  contrast on every built-in background.
- Put Settings in the top-right corner. The quiet All apps launcher sits at the
  bottom of the page, after the cards, and never covers them.
- Keep search, add/edit/delete controls, statistics, and management toolbars out
  of the default home view.
- An empty collection should explain how to add or choose apps without filling
  the home screen with onboarding panels.

## Panels and Actions

- Right-clicking the background opens All apps. The bottom launcher, Settings,
  Space, and `/` provide alternate entry points, and typing on home starts a
  search. Links and editable text retain their normal context menu. Space keeps
  its native action on a focused link or button.
- All apps opens as a plain launcher: a search box and icon tiles for the complete
  collection. Edit adds addresses, home selection, editing controls, and a final
  add tile; an empty collection shows the add tile without it.
- Search has focus when All apps opens, except on touch devices, where it would
  raise the on-screen keyboard. The first match is highlighted, arrow keys move
  the highlight across the grid, and Enter opens it. Keep the search box in place
  while results change.
- Opening an app closes All apps. A modified click keeps it open.
- Settings contains appearance, clock, background, Manage apps, Customize Harbor,
  and editing access. Keep it near its top-right trigger on larger screens, and
  keep instructions out of it.
- Customize Harbor edits the shared title, page icon, and custom background with
  the same explicit save/cancel pattern as the service editor. Until an image
  exists, the Custom background tile uploads one directly.
- Add/edit forms use labeled fields, explicit save/cancel actions, an icon
  preview, and Show on home. Closing the editor returns to All apps with the same
  search and scroll position.
- Explain failures near the action and preserve the entered form values.
- Show toasts above open panels, and give failures a different icon from successes.
- An outside click dismisses a panel only when the press also starts outside it, so
  selecting text past the edge keeps a form open.
- Confirm deletion; hiding a card must never delete its service.

## Accessibility and Responsiveness

- Use semantic links for destinations and buttons for actions. Give icon-only
  buttons an accessible name and maintain visible keyboard focus.
- Keep dialogs bounded to the viewport, with scrollable content. Support Escape,
  close controls, and outside-click dismissal where appropriate.
- Keep essential actions available without hover or right-click. Design primary
  touch actions for a 44px target, even when the visible icon is smaller.
- Reflow cards on small screens without horizontal page overflow. Keep a useful
  two-column home grid on ordinary phones.
- Respect reduced-motion preferences and avoid continuous decorative animation.
- Use short, interruptible transform/opacity transitions for glass surfaces,
  with a softer entrance and a quicker exit. Keep blur radii and shadows static
  during motion; frost individual surfaces instead of the full-screen backdrop.
- Reuse unchanged service cards during filtering and updates so icons and focus
  remain stable. Searching All apps must not rebuild the home grid.
- Provide opaque glass fallbacks when backdrop filtering is unavailable or the
  browser requests reduced transparency.
- Use system fonts, local assets, and CSS variables for shared appearance roles.
  Do not introduce external font or icon requests for decoration.

## Reference and Ownership

The clock-first composition is inspired by Lime Start Page; Harbor uses cards
on home and a separate All apps panel. Asset provenance and the reference link
are recorded in [ASSETS.md](ASSETS.md).
