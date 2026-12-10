# ARID — Endayesus Campus Guide

ARID is a mobile-first campus guide prototype for Mekelle University Endayesus (Arid) Campus. The current build combines the existing MapLibre satellite map with reusable React UI components. Campus directory entries are temporary mock content until the real building and office dataset is collected.

## Run the project

Requirements: Node.js 20 or newer and npm.

```bash
npm ci
npm run typecheck
npm run build:demo
npm run test:demo
npm run preview
```

Open `http://localhost:8013/demo.html`. The preview script uses port 8013 so it does not conflict with earlier map-only or previous UI preview servers. Keep an internet connection active for Esri satellite imagery and terrain tiles. The MapLibre worker files are copied beside the demo during the build; the demo does not load the MapLibre library from a CDN.

To inspect the primary phone layout in Chrome DevTools, open the device toolbar with `Ctrl+Shift+M` and choose a viewport around 360–430 CSS pixels wide. At 960px and above, the desktop layout uses a left navigation/search sidebar beside the map. The sidebar can collapse completely; the map then fills the full available width. When the sidebar is shown again, it takes layout width and pushes the map rather than covering it.

The optional browser interaction suite is run with:

```bash
npm test
```

On Linux, when Chromium is installed at `/usr/bin/chromium`, run `CHROME_PATH=/usr/bin/chromium npm test`. The browser suite needs permission to access its local test server; environments that block localhost browser requests may reject it before the app loads.

## UI direction and reusable components

The canonical mobile layout reference is included at `design/ARID-Mobile-UI-Reference.webp`. It defines the three-screen experience: map home, place search/results, and place details. Responsive sizing is mobile-first; the desktop layout is a wider adaptation, not the source design.

### Icon system

ARID uses one shared, local outline icon component in `src/components/ui/Icon.tsx`. Every icon follows the same 24px viewBox, 2px stroke, rounded caps/joins, and `currentColor`, so it adapts to light and dark themes. The symbols are Lucide-style outline drawings, kept in the project rather than importing the `lucide-react` package; this avoids a runtime CDN and a new network dependency. Use semantic icons consistently: map pin for Map, heart for Saved, navigation arrow for Directions, ellipsis for More, building/briefcase/grid for place categories, graduation cap for Departments, and sun/moon/monitor for appearance settings. Avoid emoji icons, sparkles as decoration, and mixed icon styles.

### Color system

Palette B is active: **Lime `#32CD32` + Ink Black `#00000E` + Pale Sage `#E1EBC8`**. The light theme uses warm-white surfaces, ink-black primary text, high-contrast secondary text (`#455044` in light mode and `#C5D0C0` in dark mode), and lime for selected states and important actions. Light-mode borders are deliberately more defined (`#94A28A` for general dividers and `#718066` for interactive outlines) so cards, fields, and controls remain legible on pale surfaces. Lime buttons use ink-black labels to preserve contrast. The dark theme uses an ink-black canvas, deep slate panels, soft light text, secondary text `#C5D0C0`, and lime interaction accents.

Palette A — **Neon Mint `#00F5A0` + Charcoal Gray `#282D32`** — remains saved in `design/` and `src/theme/tokens.ts` as an alternative. Change centralized tokens rather than hard-coding colors in components.

Typography uses the operating system's `system-ui` font stack to better match the user's desktop and mobile environment. Text, icons and touch targets have been enlarged for mobile readability. The search focus treatment follows the rounded pill shape. The mobile Explore sheet starts fully collapsed: only an up-arrow handle remains above the bottom navigation, leaving the map visible. The sheet uses a fixed expanded height and translates into view; its three quick-link tiles stay hidden until the opening motion is complete, preventing partial/cropped tiles mid-transition. Tap or swipe up to reveal the Explore content; the handle changes to a down arrow to collapse it again. Search categories use a four-column mobile layout so All, Buildings, Offices, and Facilities remain visible together; desktop uses flexible wrapping inside the sidebar. Search results scroll in their own slim, theme-aware list, with the sample-data note removed from below the last mobile result. Settings has a taller mobile sheet and a dedicated scroll area so both appearance controls and palette swatches remain reachable. Desktop keeps the Explore shortcuts and place list in its left sidebar.

Appearance offers Light, Dark and System modes using large, clearly selected controls. The selection is saved in local storage and System follows the device's color preference.

## Video review refinements

The 7 December 2026 screencast was reviewed from beginning to end. The latest UI pass addresses the issues visible in that recording:

- Prevents the final Student Services result from being obscured by a fixed sample-data note.
- Uses a thinner scrollbar for the place list and settings content.
- Keeps all four category chips visible at mobile widths, with a four-column layout on phones and flexible wrapping on desktop.
- Delays the Explore panel's quick-link content until the panel has finished opening, so the three tiles are not revealed while they are still clipped by the moving sheet.
- Gives Settings a taller mobile sheet and its own scrollable content region.
- Strengthens light-theme borders while leaving the dark theme's surface palette unchanged.
- Moves the expandable map attribution alongside the scale indicator on the lower-left, leaving the right edge for ARID's custom map controls.
- Keeps the desktop sidebar as a push layout; collapsing it allows the map to fill the viewport.

The static UI checks cover these layout rules. The browser interaction suite could not run in the restricted build environment because Chromium navigation to its local test server was blocked; run `npm test` locally to validate map interactions in your browser.

## Saved places

Saved places are stored in browser local storage on the current device. Users can save/unsave a place from its detail panel, revisit saved entries in the Saved tab, and remove items directly from the list. This persistence is local to the browser; it is not account sync or cloud storage.

## Reusable project structure

```text
src/
├── components/
│   ├── ui/          # icons, buttons, search, chips, sheets, navigation
│   ├── map/         # ARID-styled map controls
│   └── places/      # reusable campus place cards
├── data/            # mock campus places (replaceable)
├── screens/         # map home, search, details, saved, directions and more
├── styles/          # ARID responsive styles and light/dark themes
├── theme/           # centralized palette, radius and shadow tokens
├── types/           # shared campus-place types
├── CampusSatelliteMap.web.tsx
└── campusMapConfig.ts

demo/                # standalone React app entry
test/                # browser interaction and built-demo checks
tools/               # build and project checks
design/              # approved UI and palette references
```

The MapLibre component still owns camera, zoom, 2D/3D, recenter and geolocation behavior. The surrounding ARID screen receives map-action callbacks and renders the UI controls, so screen components do not duplicate map logic.

## Mock-data warning

The names "Main Library", "Administration", "Lecture Halls" and "Student Services" are illustrative UI examples. They are not a verified directory of Endayesus Campus. No building coordinates, official descriptions, contacts, opening hours or walking routes are being claimed. Replace `src/data/mockPlaces.ts` with collected and verified campus data when it is available; the UI components can remain in place.

## Map details and attribution

- Satellite photos use Esri World Imagery.
- Terrain elevation uses AWS Terrain Tiles / Mapzen.
- The 3D camera uses real elevation terrain and a tilted view; it does not fabricate 3D building models.
- Both 2D and 3D request native imagery through level 19. The camera may zoom to level 20 by reusing level-19 imagery pixels; that does not create additional source detail.
- The campus camera envelope in `src/campusMapConfig.ts` is an approximate viewing boundary, not an official or surveyed property boundary.
- Keep provider attribution visible and review provider terms and usage limits before publishing.

## Location behavior

Device geolocation requires HTTPS or `localhost` and the user's permission. The map waits for fresh, stable readings and rejects reported accuracy worse than 35 metres rather than drawing a misleading precise dot. If the browser cannot provide a dependable reading, the user can place a manual pin, which is identified as manual and not GPS. Desktop geolocation may be approximate, so test on a phone with precise device location enabled for the best result.
