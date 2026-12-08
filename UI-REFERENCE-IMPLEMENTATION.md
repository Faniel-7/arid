# ARID UI reference implementation

This update follows the supplied ARID desktop and mobile reference screens while keeping the existing application structure and interactions. Copies of the two latest reference boards are included in `design/` as `ARID-Desktop-Reference.webp` and `ARID-Explore-Mobile-Reference.webp`.

## Desktop layout

- Persistent 72px ink navigation rail for Map, Saved, Routes, and More.
- 380px light navigation sidebar with campus identity, search, category chips, and the place list.
- Satellite map fills the remaining space.
- An arrow control sits on the sidebar/map boundary; collapsing the sidebar gives the map the recovered width without placing a panel over it.
- Map controls sit at the upper-right of the map.

## Mobile layout

- Pale-sage/light home header with campus pill, theme toggle, large heading, and a translucent black search field. No category circles float over the satellite map; category access remains inside the expanded Explore panel.
- The default Explore state is a slim arrow-only strip that leaves the map visible. The handle toggles the sheet, and dragging upward/downward also expands/collapses it.
- Numbered place cards appear only after expanding Explore. They sit inside the panel scroll area, use a compact card size, and are no longer covered by the home header.
- The mobile bottom navigation is full-width and flush to the bottom edge, with rectangular active-item styling instead of a floating pill.
- Dark mode retains the same map-first structure with near-black green panels, lime highlights, and a dark Directions information card.
- Search, place details, saved places, and directions retain their own sheets/screens.

## Map stability and navigation behavior

- The map now opens in overhead 2D, matching the reference's default camera.
- The 3D control is optional and tilts the camera; it does not attach an incomplete elevation mesh. This avoids the warped tile patches seen in the earlier preview.
- Returning to Map in either theme returns the sheet to its compact state rather than expanding over the map.
- The opaque diagonal grid treatment was removed so satellite imagery remains visible.
- The map controls' bottom offset follows the expanded sheet height, preventing controls from being hidden behind the panel.

## Data accuracy note

The current `src/data/mockPlaces.ts` entries are sample UI data and are explicitly marked as unverified. They do not contain latitude/longitude coordinates. The project also does not currently provide a verified pedestrian route graph. Therefore:

- place names and opening information shown in the interface are illustrative sample content;
- map markers and walking paths are not geospatially verified;
- the directions screen is an illustrative preview, not live turn-by-turn navigation;
- actual walking time, distance, directions, and opening hours must be populated from verified campus data before being presented as factual.

The map continues to use the existing Esri satellite imagery source. No fabricated campus coordinates or paths have been added.

## Validation

The following source and design checks pass in the delivered source tree:

- `npm run typecheck`
- `npm run build:demo`
- `npm run test:demo` (53 static/design checks)

`npm test` includes a Playwright browser test that requires local HTTP navigation. In the current execution environment, the browser runtime blocks localhost navigation with `ERR_BLOCKED_BY_ADMINISTRATOR`, so I could not complete browser-driven visual and interaction testing here.
