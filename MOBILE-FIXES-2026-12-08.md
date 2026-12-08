# ARID mobile refinements — 8 December 2026

These changes are based on the supplied 74-second mobile screen recording. They are intentionally scoped to screens at widths below 960px; desktop styles and the desktop sidebar/map layout are unchanged.

## Mobile changes

- Removed the four circular Buildings, Offices, Facilities, and Saved shortcuts from the map overlay so the satellite map is not obstructed.
- Reduced the collapsed Explore sheet to a 64px arrow-only strip.
- Numbered place cards (`01`, `02`, and so on) now render only while Explore is expanded. They are placed inside the Explore panel's scrollable content, immediately below the Explore heading, at a compact width and height.
- Hide the map-home heading/search header while Explore is expanded, preventing it from covering the top of the sheet and cropping the numbered cards.
- Changed the map-home search field to translucent black with background blur.
- Changed the mobile bottom navigation to a full-width footer flush with the bottom edge. The active item is lime with a small rectangular corner radius instead of a circular pill.
- Changed the dark-mode Directions information card and its secondary action to the same near-black/forest surface family used by other dark cards.

## Desktop preservation

All new visual overrides are inside `@media (max-width: 959px)` (with the compact-height override also limited to widths below 960px). The desktop rail, sidebar, collapse arrow, map sizing, and desktop styles were not changed.

## Validation

- `npm run typecheck` — passed.
- `npm run build:demo` — passed.
- `npm run test:demo` — all 53 static/design checks passed.
- `npm test` — browser-based test could not start because this execution environment blocks both localhost and file navigation in Chromium (`ERR_BLOCKED_BY_ADMINISTRATOR`). Visual interaction testing should therefore be completed in the user's Chrome browser.
