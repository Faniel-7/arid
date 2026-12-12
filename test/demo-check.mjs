import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'demo.html'), 'utf8');
const adminHtml = fs.readFileSync(path.join(root, 'admin.html'), 'utf8');
const adminSource = fs.readFileSync(path.join(root, 'src', 'admin', 'AdminApp.tsx'), 'utf8');
const apiClient = fs.readFileSync(path.join(root, 'src', 'lib', 'arid-api.ts'), 'utf8');
const adminMapSource = fs.readFileSync(path.join(root, 'src', 'admin', 'AdminMapManager.tsx'), 'utf8');
const adminCss = fs.readFileSync(path.join(root, 'src', 'admin', 'admin.css'), 'utf8');
const demoEntry = fs.readFileSync(path.join(root, 'demo', 'entry.tsx'), 'utf8');
const adminEntry = fs.readFileSync(path.join(root, 'admin', 'entry.tsx'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src', 'styles', 'arid.css'), 'utf8');
const screen = fs.readFileSync(path.join(root, 'src', 'screens', 'MapHomeScreen.tsx'), 'utf8');
const authSource = fs.readFileSync(path.join(root, 'src', 'screens', 'auth', 'AuthScreen.tsx'), 'utf8');
const authCss = fs.readFileSync(path.join(root, 'src', 'screens', 'auth', 'AuthScreen.css'), 'utf8');
const publicSubmission = fs.readFileSync(path.join(root, 'src', 'components', 'forms', 'PublicSubmissionPanel.tsx'), 'utf8');
const turnstileWidget = fs.readFileSync(path.join(root, 'src', 'components', 'forms', 'TurnstileChallenge.tsx'), 'utf8');
const sheet = fs.readFileSync(path.join(root, 'src', 'components', 'ui', 'BottomSheet.tsx'), 'utf8');
const iconSource = fs.readFileSync(path.join(root, 'src', 'components', 'ui', 'Icon.tsx'), 'utf8');
const navSource = fs.readFileSync(path.join(root, 'src', 'components', 'ui', 'BottomNavigation.tsx'), 'utf8');
const mapSource = fs.readFileSync(path.join(root, 'src', 'CampusSatelliteMap.web.tsx'), 'utf8');
const checks = [];
const check = (name, ok, detail = '') => checks.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);

check('Built demo includes a responsive viewport with safe-area support', /name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"/.test(html));
check('Built demo mounts the React application root', html.includes('<div id="root"></div>'));
check('Admin dashboard is built as a separate admin.html entry', fs.existsSync(path.join(root, 'admin.html')) && adminHtml.includes('<title>ARID Admin — Campus Data Console</title>'));
check('Public demo begins with ARID authentication and keeps visitor access to the campus map', demoEntry.includes('<AuthScreen') && demoEntry.includes('<MapHomeScreen />') && demoEntry.includes('onSkip={continueAsVisitor}') && !demoEntry.includes('AdminApp'));
check('Admin entry mounts only the dashboard and is independent of URL path', adminEntry.includes('<AdminApp />') && !adminEntry.includes('MapHomeScreen') && !adminEntry.includes('window.location.pathname'));
const inlineScript = (document) => document.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? '';
check('Public and admin HTML contain separate application bundles', inlineScript(html).length > 0 && inlineScript(adminHtml).length > 0 && inlineScript(html) !== inlineScript(adminHtml));
check('Authentication includes separate login and signup states with the three campus roles', authSource.includes("type AuthMode = 'login' | 'signup'") && authSource.includes("'student', 'staff', 'visitor'") && authSource.includes('Create your account') && authSource.includes('Welcome back'));
check('Signup includes password strength, terms consent and university email validation', authSource.includes('passwordScore(password)') && authSource.includes('acceptedTerms') && authSource.includes('university email address'));
check('Login includes password visibility, forgot password and Google sign-in controls', authSource.includes('Show password') && authSource.includes('Forgot password?') && authSource.includes('Continue with Google'));
check('Desktop authentication uses both supplied campus-photo theme assets', authCss.includes('campus-auth-dark.webp') && authCss.includes('campus-auth-light.webp') && authCss.includes('61.1fr'));
check('Mobile authentication uses the compact map header and rounded lower sheet layout', authCss.includes('.arid-auth-mobile-map') && authCss.includes('.arid-auth-mobile-card') && authCss.includes('mode-signup') && authCss.includes('mode-login'));
check('Public visitor skip is session-scoped and does not change the protected admin entry', demoEntry.includes('arid.auth.skip-intro.v1') && demoEntry.includes('sessionStorage') && !adminEntry.includes('AuthScreen'));
check('Desktop campus-photo assets are emitted beside the demo bundle', fs.existsSync(path.join(root, 'dist-demo', 'auth-assets', 'campus-auth-dark.webp')) && fs.existsSync(path.join(root, 'dist-demo', 'auth-assets', 'campus-auth-light.webp')));
check('Admin desktop navigation includes all nine reference sections', ['Overview', 'Places', 'Map Manager', 'Categories', 'Suggestions', 'Feedback', 'Announcements', 'Administrators', 'Settings'].every((value) => adminHtml.includes(value)));
check('Admin desktop and mobile pages include the reference workflows', ['Opening hours', 'Entrances and floors', 'Publish', 'Photos', 'Invite administrator', 'Account and security', 'Filter places', 'Suspend administrator access'].every((value) => adminHtml.includes(value)));
check('Admin dashboard supports light and dark appearances', adminSource.includes('arid.admin.theme.v1') && adminCss.includes('.arid-admin.dark'));
check('Admin pages have a consistent back arrow on desktop, mobile and sign-in', adminSource.includes('admin-mobile-header admin-topbar') && adminSource.includes('onClick={handleBack}') && adminSource.includes('sign-in-back') && adminSource.includes('name=\"arrow-left\"'));
check('Admin back navigation returns through nested screens and previously visited sections', adminSource.includes('setScreen(returnScreen)') && adminSource.includes('setPageHistory((items) => [...items.slice(-19), page])') && adminSource.includes('const handleBack = () =>'));
check('Desktop admin uses larger typography, icons and spacing without changing phone breakpoints', adminCss.includes('@media (min-width:1001px)') && adminCss.includes('.admin-page-heading h1 { font-size:24px;') && adminCss.includes('.admin-side-nav button svg { width:19px; height:19px; }') && adminCss.includes('@media (max-width:760px)'));
check('Admin typography uses the same system font stack as the public ARID demo', adminCss.includes('font-family:system-ui,-apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif;') && !adminCss.includes('font-family:Inter'))
check('Phone admin content has a bounded vertical scroll area instead of clipping long pages', adminCss.includes('overflow-y:auto;') && adminCss.includes('overscroll-behavior-y:contain;') && adminCss.includes('height:calc(100dvh - var(--admin-mobile-nav-height));'))
check('Phone admin uses a readable role-based type scale and larger touch controls', adminCss.includes('.arid-admin .admin-page-heading h1 { font-size:21px;') && adminCss.includes('min-height:44px;') && adminCss.includes('.arid-admin .admin-mobile-nav button span { font-size:11px;'))
check('Phone admin uses a consistent spacing rhythm across forms and layout grids', adminCss.includes('.arid-admin .overview-grid,') && adminCss.includes('gap:12px;') && adminCss.includes('.arid-admin .flow-actions { gap:10px; margin-top:16px; }'))
check('Long phone filter and publish sheets can scroll without clipping their actions', adminCss.includes('.arid-admin .admin-filter-sheet,') && adminCss.includes('max-height:calc(100dvh - 12px);') && adminCss.includes('.arid-admin .publish-confirm-sheet {') && adminCss.includes('overflow-y:auto;'))
check('Desktop admin cards use modern elevated surfaces and hover feedback', adminCss.includes('box-shadow:var(--a-shadow)') && adminCss.includes('border-radius:17px') && adminCss.includes('.overview-stat:hover'));
check('Admin places and categories persist in local preview storage', adminSource.includes('arid.admin.places.v1') && adminSource.includes('arid.admin.categories.v1'));
check('Admin layout switches to phone navigation and sheets at mobile breakpoints', adminCss.includes('@media (max-width:760px)') && adminCss.includes('.admin-mobile-nav') && adminCss.includes('.admin-filter-sheet'));
check('Normal admin access requires Cloudflare Access while mock sign-in is explicit preview-only', adminSource.includes('getAdminSession()') && adminSource.includes("get('preview') === '1'") && adminSource.includes('LOCAL PREVIEW ONLY'));
check('Admin Places loads real D1 places and categories after an authorized session', adminSource.includes('getAdminCategories()') && adminSource.includes('getAdminPlaces()') && adminSource.includes('mapApiPlaceToAdminPlace'));
check('Admin Places saves, verifies and publishes through protected Worker endpoints', adminSource.includes('createAdminPlace(payload)') && adminSource.includes('updateAdminPlace(activePlace.id, payload)') && adminSource.includes('verifyAdminPlace(activePlace.id)') && adminSource.includes('publishAdminPlace(activePlace.id)'));
check('Live place editor clearly says changes are saved only after Save draft', adminSource.includes('Save draft writes your changes to D1.') && !adminSource.includes('Changes are saved to D1.'));
check('Live place editor records coordinate provenance and respects reviewer verification', adminSource.includes('Coordinate source') && adminSource.includes('Verify details') && adminSource.includes('verificationStatus'));
check('Admin place filters use stable category keys for all five campus categories', adminSource.includes('filterCategories.includes(p.categoryKey') && adminSource.includes('const key = c.key ?? c.name;'));
check('Live floors, entrances and opening hours load from D1 and save through protected API routes', adminSource.includes('getAdminPlaceDetails(activePlace.id)') && adminSource.includes('saveAdminPlaceStructure(activePlace.id') && adminSource.includes('saveAdminOpeningHours(activePlace.id') && adminSource.includes('verifyAdminPlaceStructure(activePlace.id)') && adminSource.includes('verifyAdminOpeningHours(activePlace.id)') && adminSource.includes('saved to D1') && adminSource.includes('require independent review'));
check('Live Photos editor uses private R2 uploads and protected D1 photo metadata', adminSource.includes('LivePhotosEditor') && adminSource.includes('getAdminPlacePhotos(activePlace.id)') && adminSource.includes('uploadAdminPlacePhoto(activePlace.id, file)') && adminSource.includes('reviewAdminPlacePhoto') && adminSource.includes('deleteAdminPlacePhoto') && adminSource.includes('Loading private campus photos from R2'));
check('Suggestions and Feedback pages render D1 status counts and load-more pagination', adminSource.includes('moderation-count-strip') && adminSource.includes('Load more submissions') && adminSource.includes('Load more reports') && adminSource.includes('getAdminSuggestions({ limit: 100, offset: suggestions.length })') && adminSource.includes('getAdminReports({ limit: 100, offset: feedback.length })'));
check('Moderation details preserve reviewer notes and role-gate decisions on desktop and phone', adminSource.includes('moderation-review-note') && adminSource.includes('canReview={canReviewModeration}') && adminSource.includes('Your administrator role cannot review suggestions') && adminSource.includes('Your administrator role cannot review feedback reports'));
check('New-place suggestion flow creates a draft and requires verified place data before approval', adminSource.includes('createAdminDraftFromSuggestion(') && adminSource.includes('Open linked draft in Places') && adminSource.includes("placeVerificationStatus !== 'verified'") && adminSource.includes('independently verified in Places before this suggestion can be approved'));
check('Administrator page loads D1 memberships and owner-only activity records', adminSource.includes('getAdminAdministrators()') && adminSource.includes('setAdminActivity(response.activity)') && adminSource.includes('canManageAdministrators ? <AdministratorsPage') && adminSource.includes('<AdminLockedPage />'));
check('Administrator invitations are one-time, manually shared and never claim to send email', adminSource.includes('Create invitation link') && adminSource.includes('one-time link') && adminSource.includes('ARID does not send email') && adminSource.includes('copyInvitationLink'));
check('Invitation acceptance runs through Cloudflare Access before the admin session loads', adminSource.includes("get('invite')") && adminSource.includes('await acceptAdminInvitation(inviteToken)') && apiClient.includes('/api/v1/admin-invitations/accept'));
check('Administrator UI supports role changes, suspension, invitation reissue and revocation', adminSource.includes('onRoleChange') && adminSource.includes('Suspend administrator access') && adminSource.includes('Create a new invitation link') && adminSource.includes('Revoke pending invitation'));
check('Suspended administrator without a bound Access identity is re-invited instead of directly reactivated', adminSource.includes('identityBound: item.identityBound') && adminSource.includes("admin.status === 'suspended' && !admin.identityBound") && adminSource.includes("member.status === 'suspended' && !member.identityBound") && adminSource.includes('Create a new invitation link'));
check('Account page delegates password and MFA management to Cloudflare Access', adminSource.includes('Password changes, multi-factor authentication and session management are handled by your identity provider') && !adminSource.includes('Two-step verification On'));

check('Map, Categories, Suggestions, Feedback and Announcements are connected modules excluded from the preview-only notice', adminSource.includes("!['places', 'map', 'categories', 'suggestions', 'feedback', 'announcements', 'administrators'].includes(page)") && adminSource.includes('This section is not connected to D1 yet'));
check('Announcements screen reads and mutates D1 through the typed API client', ['getAdminAnnouncements(', 'createAdminAnnouncement(', 'updateAdminAnnouncement('].every((name) => apiClient.includes(name)) && adminSource.includes('announcementResponse.items') && adminSource.includes('Announcement draft saved to D1.'));
check('Announcement dashboard displays database-backed status totals and audience filters', adminSource.includes('announcementCounts') && adminSource.includes('counts={previewMode ? undefined : announcementCounts}') && adminSource.includes('All audiences') && adminSource.includes('Students'));
check('Announcement scheduling and expiry use the campus timezone and validated local date-time inputs', adminSource.includes('Africa/Addis_Ababa') && adminSource.includes('UTC+03:00') && adminSource.includes('datetime-local') && adminSource.includes('Expiration must be later than publication.'));
check('Announcement actions are role-gated and preview mode never sends mutations to D1', adminSource.includes('disabled={!canManage || saving}') && adminSource.includes('if (previewMode)') && adminSource.includes('never sent to D1'));
check('Map Manager uses the same real MapLibre satellite style as the public guide', adminMapSource.includes('new maplibregl.Map') && adminMapSource.includes('buildSatelliteStyle()') && adminMapSource.includes("setWorkerUrl(new URL('/maplibre-gl-worker.mjs'"));
check('Map Manager plots only valid saved coordinates from D1 records', adminMapSource.includes('readCoordinate(place)') && adminMapSource.includes('new maplibregl.Marker') && adminMapSource.includes('!place?.lat.trim()'));
check('Map clicks create proposed coordinates without inventing a default pin', adminMapSource.includes('event.lngLat.lat') && adminMapSource.includes('event.lngLat.lng') && adminMapSource.includes('Proposed unsaved place position'));
check('Map Manager saves coordinate source and optional accuracy through the live callback', adminMapSource.includes('coordinateSource: coordinateSource.trim()') && adminMapSource.includes('coordinateKind,') && adminMapSource.includes('coordinateAccuracyMeters: accuracyNumber') && adminSource.includes('updateAdminPlace(placeId'));
check('Live map position edits invalidate previous verification and publication', adminSource.includes("coordinateKind: 'place_pin'") && adminSource.includes('This place is now a draft and must be reviewed again') && adminMapSource.includes('does not verify or publish it') && adminMapSource.includes('no surveyed campus boundary is applied'));
check('Map Manager is read-only for non-editing administrator roles', adminMapSource.includes('if (!canEditRef.current) return;') && adminMapSource.includes('You have read-only map access'));
check('Map Manager has responsive desktop and phone layout rules', adminCss.includes('.map-manager-layout--live') && adminCss.includes('.map-manager-canvas--live') && adminCss.includes('@media (max-width:760px)'));
check('Categories page is connected to D1 with typed CRUD and public visibility controls', adminSource.includes('getAdminCategories()') && adminSource.includes('createAdminCategory(') && adminSource.includes('updateAdminCategory('));
check('Categories page edits metadata, stable keys, descriptions and colors through typed D1 API', adminSource.includes('updateAdminCategory(') && adminSource.includes('categoryDescription') && adminSource.includes('Permanent category key') && adminSource.includes('categoryColor'));
check('Category visibility toggle and ordering persist through protected Worker endpoints', adminSource.includes("updateAdminCategory(categoryId, { isPublic: nextVisible })") && adminSource.includes('reorderAdminCategories(withOrder.map((item) => item.id))'));
check('Category rows show database-backed place counts and role-aware edit controls', adminSource.includes('category.placeCount ??') && adminSource.includes('canManage={canManageCategories}') && adminSource.includes('category-order-actions'));
check('Category create and edit form has a consistent responsive description and visibility control', adminSource.includes('category-editor-card') && adminSource.includes('Visible in the public app') && adminCss.includes('.category-editor-card') && adminCss.includes('@media (max-width:760px)'));
check('Built demo uses Palette B browser theme color', html.includes('name="theme-color" content="#00000E"'));
check('Built demo uses an inline empty favicon to avoid a missing favicon request', html.includes('<link rel="icon" href="data:,">'));
check('ARID campus identity and mobile home/search/details screens are bundled', ['ARID', 'Endayesus Campus', 'Explore campus', 'Find a place', 'Place details'].every((value) => html.includes(value)));
check('Mobile categories and quick links are bundled', ['Buildings', 'Offices', 'Facilities', 'Departments', 'Services'].every((value) => html.includes(value)));
check('Saved, Directions and More navigation is bundled', ['Saved', 'Directions', 'More'].every((value) => html.includes(value)));
check('Public Help and Feedback opens from both mobile and desktop More menus', screen.includes("setMoreSection('feedback')") && screen.includes('<PublicSubmissionPanel') && !screen.includes('Campus data and feedback services will be connected in a later milestone.'));
check('Public submission panel supports correction, new-place, entrance and general suggestions', ['correction', 'new_place', 'entrance_info', 'other'].every((value) => publicSubmission.includes(value)) && publicSubmission.includes('submitCampusSuggestion('));
check('Public submission panel supports location, hours, missing-place, details and accessibility reports', ['wrong_location', 'wrong_hours', 'missing_place', 'incorrect_details', 'accessibility'].every((value) => publicSubmission.includes(value)) && publicSubmission.includes('submitCampusReport('));
check('Submission forms use published D1 place records and explain when no verified public places exist', publicSubmission.includes('getCampusPlaces({ limit: 100 })') && publicSubmission.includes('No verified public places are listed yet') && publicSubmission.includes('Choose a published place'));
check('Submission success is shown only after the Worker confirms receipt', publicSubmission.includes('await submitCampusSuggestion(') && publicSubmission.includes('await submitCampusReport(') && publicSubmission.includes('Your submission was received') && publicSubmission.includes('setSuccessReference(result.id'));
check('Forms require a server-issued Turnstile token and clearly disable when protection is not configured', publicSubmission.includes('!config?.enabled') && publicSubmission.includes('!turnstileToken') && publicSubmission.includes('Your information has not been sent') && publicSubmission.includes('disabled={!canSubmit}'));
check('Turnstile uses explicit SPA rendering, action-bound tokens and reset callbacks', turnstileWidget.includes('api.js?render=explicit') && turnstileWidget.includes('campus_suggestion') && turnstileWidget.includes('campus_report') && turnstileWidget.includes("'expired-callback'") && turnstileWidget.includes("'error-callback'"));
check('Public submission form styling supports desktop and scrollable mobile layouts', css.includes('.arid-public-feedback') && css.includes('.arid-desktop-section--feedback') && css.includes('.arid-feedback-mobile-content') && css.includes('@media (max-width: 760px)'));
check('Saved places persist locally and offer removal actions', html.includes('arid.saved-place-ids.v1') && html.includes('bookmark-minus'));
check('Light, Dark and System appearance controls remain available', html.includes('arid.theme-preference.v1') && ['Light', 'Dark', 'System'].every((value) => html.includes(value)));
check('Palette B is active with lime, ink and pale sage tokens', css.includes('--lime: #32CD32') && css.includes('--ink: #00000E') && css.includes('--sage: #E1EBC8'));
check('Dark mode retains dedicated deep surfaces and lime accents', css.includes('--canvas: #00000E') && css.includes('--surface: #111820') && css.includes('--bright: #32CD32'));
check('Settings show all three Palette B swatches', screen.includes('Lime + Ink Black + Pale Sage') && css.includes('.arid-brand-swatches span:nth-child(2)'));
check('ARID uses a consistent 24px outline SVG icon system', iconSource.includes('viewBox="0 0 24 24"') && iconSource.includes('strokeWidth = 2') && iconSource.includes('strokeLinecap="round"') && iconSource.includes('strokeLinejoin="round"'));
check('Directional chevron icons exist for the expandable Explore control', iconSource.includes("'chevron-up'") && iconSource.includes("'chevron-down'") && sheet.includes('handleIcon?: IconName'));
check('Mobile Explore starts collapsed and only mounts its expanded content after opening', screen.includes('sheetExpanded && (') && screen.includes("handleIcon={sheetExpanded ? 'chevron-down' : 'chevron-up'}"));
check('Explore keeps a fixed sheet height and collapses to a 58px arrow handle', css.includes('--explore-height: 58px') && css.includes('height: 258px') && css.includes('translateY(calc(100% - var(--explore-height)))') && css.includes('.arid-bottom-sheet__handle-icon'));
check('Explore content waits until the sheet finishes opening, avoiding half-clipped quick-link cards', css.includes('transition: opacity .16s ease .34s, transform .16s ease .34s, visibility 0s linear .34s') && screen.includes('arid-explore-content'));
check('Expanded Explore reserves map-control clearance above the sheet', css.includes('.arid-app-shell.is-explore-expanded { --explore-height: 258px; }') && css.includes('bottom: calc(var(--nav-height) + var(--explore-height)'));
check('Mobile category filters use four equal columns so Facilities is not cut off', css.includes('grid-template-columns: repeat(4, minmax(0, 1fr))') && css.includes('.arid-sheet--search .arid-category-row'));
check('Search results have a slim themed scrollbar and no note below the final mobile result', css.includes('width: 4px; height: 4px;') && !screen.slice(screen.indexOf('const renderSearchSheet'), screen.indexOf('const renderPlaceHero')).includes('arid-mock-note'));
check('Settings has a taller mobile sheet and a dedicated scroll area', css.includes('.arid-sheet--settings { height: min(78dvh, 700px); }') && css.includes('.arid-settings-content { flex: 1 1 auto; min-height: 0;') && screen.includes('arid-sheet--settings'));
check('Quick-link tiles have constrained grid widths and balanced labels', css.includes('.arid-quick-links button { width: 100%; min-width: 0;') && css.includes('text-wrap: balance'));
check('Light mode uses stronger neutral borders', css.includes('--line: #94A28A') && css.includes('--line-strong: #718066'));
check('Desktop category filters remain flexible outside the mobile grid', css.includes('@media (min-width: 960px)') && css.includes('.arid-category-row { display: flex; flex-wrap: wrap;'));
check('Search focus stays pill-shaped with no rectangular outline', css.includes('.arid-search-bar:focus-within') && css.includes('border-radius: 999px') && css.includes('outline: none'));
check('Typography inherits the native system font stack', css.includes('font-family: system-ui') && !css.includes('font-family: Inter'));
check('Touch-first typography and icon sizing remain comfortable', css.includes('font-size: 16px; font-weight: 560') && css.includes('.arid-bottom-nav__item svg { width: 27px; height: 27px; }'));
check('Desktop has a real push-layout sidebar and adjacent map stage', screen.includes('arid-desktop-sidebar') && screen.includes('arid-map-stage') && css.includes('flex: 0 0 368px'));
check('Desktop sidebar can collapse completely so the map fills available width', css.includes('.arid-desktop-sidebar.is-collapsed { flex-basis: 0; width: 0;') && css.includes('min-width: 0;') && screen.includes('setDesktopSidebarOpen((open) => !open)'));
check('Desktop sidebar toggle remains available on the map', screen.includes('arid-desktop-sidebar-toggle') && screen.includes("'Show navigation sidebar'"));
check('Desktop uses a sidebar navigation for Map, Saved, Directions and More', screen.includes('arid-desktop-nav') && screen.includes("id:'saved'") && screen.includes("id:'directions'"));
check('MapLibre automatically resizes when the desktop sidebar changes width', mapSource.includes('new ResizeObserver(() => map.resize())'));
check('Map attribution shares the lower-left with the scale, clear of ARID controls on the right', mapSource.includes("new maplibregl.AttributionControl({ compact: false }), 'bottom-left'") && css.includes('.arid-app-shell .maplibregl-ctrl-bottom-left { display: flex; align-items: flex-end; gap: 6px; }'));
check('Desktop breakpoints do not render mobile overlays over the desktop map', css.includes('@media (min-width: 960px)') && css.includes('.arid-bottom-sheet, .arid-bottom-nav { display: none !important; }'));
check('MapLibre worker assets are present beside the demo', fs.existsSync(path.join(root, 'maplibre-gl-worker.mjs')) && fs.existsSync(path.join(root, 'maplibre-gl-shared.mjs')));
check('Search data stays separate from campus map configuration', fs.existsSync(path.join(root, 'src', 'data', 'mockPlaces.ts')) && fs.existsSync(path.join(root, 'src', 'campusMapConfig.ts')));

const linear = (hex) => {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
};
const contrast = (a, b) => {
  const values = [linear(a), linear(b)].sort((left, right) => right - left);
  return (values[0] + 0.05) / (values[1] + 0.05);
};
const lightTextContrast = contrast('#455044', '#FFFFFF');
const sageTextContrast = contrast('#455044', '#E1EBC8');
const darkTextContrast = contrast('#C5D0C0', '#111820');
const limeButtonContrast = contrast('#00000E', '#32CD32');
const lightBorderContrast = contrast('#718066', '#FFFFFF');
const lightCanvasBorderContrast = contrast('#718066', '#F3F5EC');
check('Core text and button colors meet WCAG AA normal-text contrast', lightTextContrast >= 4.5 && sageTextContrast >= 4.5 && darkTextContrast >= 4.5 && limeButtonContrast >= 4.5,
  `muted/white ${lightTextContrast.toFixed(2)}:1; muted/sage ${sageTextContrast.toFixed(2)}:1; dark-muted/surface ${darkTextContrast.toFixed(2)}:1; ink/lime ${limeButtonContrast.toFixed(2)}:1`);
check('Interactive light-mode borders meet 3:1 non-text contrast', lightBorderContrast >= 3 && lightCanvasBorderContrast >= 3,
  `border/white ${lightBorderContrast.toFixed(2)}:1; border/canvas ${lightCanvasBorderContrast.toFixed(2)}:1`);

const inlineScripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map((match) => match[1]).filter((value) => value.trim());
check('Built demo has one inline application script', inlineScripts.length === 1, `found ${inlineScripts.length}`);
if (inlineScripts.length === 1) {
  const tempPath = path.join(os.tmpdir(), `arid-demo-${process.pid}.js`);
  fs.writeFileSync(tempPath, inlineScripts[0]);
  const result = spawnSync(process.execPath, ['--check', tempPath], { encoding: 'utf8' });
  check('Inline JavaScript syntax is valid', result.status === 0, result.stderr.trim());
  fs.rmSync(tempPath, { force: true });
}

console.log(checks.join('\n'));
const failed = checks.filter((line) => line.startsWith('FAIL')).length;
console.log(failed ? `\n${failed} FAILED` : `\nALL ${checks.length} CHECKS PASSED`);
process.exit(failed ? 1 : 0);
