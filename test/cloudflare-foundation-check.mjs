import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { build } from 'esbuild';

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
let passed = 0;
let failed = 0;
function check(name, condition) {
  if (condition) { console.log(`PASS  ${name}`); passed += 1; }
  else { console.error(`FAIL  ${name}`); failed += 1; }
}

const migration1 = read('migrations/0001_initial_schema.sql');
const migration2 = read('migrations/0002_seed_endayesus_categories.sql');
const migration3 = read('migrations/0003_multilingual_names_and_navigation.sql');
const migration4 = read('migrations/0004_photo_management.sql');
const migration5 = read('migrations/0005_suggestion_draft_link.sql');
const migration6 = read('migrations/0006_announcement_targeting.sql');
const migration7 = read('migrations/0007_admin_identity_and_management.sql');
const worker = read('worker/index.ts');
const config = read('wrangler.jsonc');
const cloudflareConfig = JSON.parse(config);
const buildScript = read('tools/build-cloudflare.mjs');
const apiClient = read('src/lib/arid-api.ts');
const adminApp = read('src/admin/AdminApp.tsx');
const adminCss = read('src/admin/admin.css');
const docs = read('docs/cloudflare/ARCHITECTURE.md') + read('docs/cloudflare/SETUP.md') + read('docs/cloudflare/SECURITY.md') + read('docs/cloudflare/API.md') + read('docs/cloudflare/PHOTO_MANAGEMENT.md') + read('docs/cloudflare/ANNOUNCEMENTS.md') + read('docs/cloudflare/ADMIN_ACCOUNTS.md');
const mapStyle = read('src/campusMapConfig.ts');
const mapRenderer = read('src/CampusSatelliteMap.web.tsx');

check('Cloudflare Workers Static Assets is the configured host', config.includes('"main": "worker/index.ts"') && config.includes('"directory": "./dist"'));
check('Clean /admin and /demo URLs resolve to their matching HTML entry files', config.includes('\"html_handling\": \"auto-trailing-slash\"') && buildScript.includes("'demo.html'") && buildScript.includes("'admin.html'"));
check('Only /api requests run through the Worker before assets', Array.isArray(cloudflareConfig.assets?.run_worker_first) && cloudflareConfig.assets.run_worker_first.length === 1 && cloudflareConfig.assets.run_worker_first[0] === '/api/*');
check('D1 and R2 bindings point to configured resources',
  cloudflareConfig.d1_databases?.some((binding) =>
    binding.binding === 'DB' &&
    binding.database_name === 'arid-campus' &&
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(binding.database_id) &&
    binding.database_id !== '00000000-0000-0000-0000-000000000000'
  ) &&
  cloudflareConfig.r2_buckets?.some((binding) =>
    binding.binding === 'CAMPUS_MEDIA' &&
    binding.bucket_name === 'arid-campus-media'
  ));
check('Cloudflare build preserves the existing public and admin HTML pages', buildScript.includes("'demo.html'") && buildScript.includes("'admin.html'") && buildScript.includes("'index.html'"));
const stagedDemoPath = path.join(root, 'dist', 'demo.html');
const stagedAdminPath = path.join(root, 'dist', 'admin.html');
const stagedDemoHtml = fs.existsSync(stagedDemoPath) ? fs.readFileSync(stagedDemoPath, 'utf8') : '';
const stagedAdminHtml = fs.existsSync(stagedAdminPath) ? fs.readFileSync(stagedAdminPath, 'utf8') : '';
const inlineBundle = (document) => document.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? '';
check('Cloudflare staged assets keep the public map and admin dashboard bundles separate', inlineBundle(stagedDemoHtml).length > 0 && inlineBundle(stagedAdminHtml).length > 0 && inlineBundle(stagedDemoHtml) !== inlineBundle(stagedAdminHtml));
check('Cloudflare stages both authentication campus-photo themes', buildScript.includes("'dist-demo', 'auth-assets'") && fs.existsSync(path.join(root, 'dist', 'dist-demo', 'auth-assets', 'campus-auth-dark.webp')) && fs.existsSync(path.join(root, 'dist', 'dist-demo', 'auth-assets', 'campus-auth-light.webp')));
check('Campus schema contains the full location model', ['campuses', 'campus_categories', 'places', 'campus_boundaries', 'place_geometries', 'place_floors', 'place_entrances', 'place_opening_hours', 'place_opening_exceptions', 'place_photos'].every((name) => migration1.includes(`CREATE TABLE IF NOT EXISTS ${name}`)));
check('Additional migration supports local-language aliases and campus routing graph', ['place_aliases', 'navigation_nodes', 'navigation_paths', "'LineString'", 'navigation_path_tenant_guard_insert'].every((value) => migration3.includes(value)));
check('Worker exposes verified campus navigation and alternate-name search', worker.includes('publicNavigation') && worker.includes("segments[4] === 'navigation'") && worker.includes('place_aliases pa') && apiClient.includes('getCampusNavigation'));
check('Private review photos use a separate authenticated route', worker.includes('async function adminMedia') && worker.includes('/api/v1/admin/media/') && worker.includes('photo_not_found'));
check('Admin mutations enforce same-origin request context', worker.includes('requireSameOrigin(request)') && worker.includes('cross_origin_request'));
check('Unicode-only campus place names can receive generated slugs', worker.includes('generatedSlug || `place-${id.slice(0, 8)}`'));
check('Public directory and photo cache windows are short and documented', worker.includes('max-age=60') && worker.includes('max-age=300') && docs.includes('up to 60 seconds'));

check('Schema includes accounts, moderation, announcements, audit and rate-limit tables', ['user_profiles', 'saved_places', 'admin_members', 'admin_invitations', 'place_suggestions', 'place_reports', 'campus_announcements', 'audit_logs', 'submission_rate_limits'].every((name) => migration1.includes(`CREATE TABLE IF NOT EXISTS ${name}`)));
check('Initial seed contains five categories and no fake place coordinates', ['building', 'office', 'facility', 'department', 'service'].every((key) => migration2.includes(`'${key}'`)) && !migration2.includes('INSERT INTO places'));
check('D1 protects publication of unverified or unmapped places', migration1.includes('places_publish_guard_insert') && migration1.includes('places_publish_guard_update') && migration1.includes('NEW.verification_status <> \'verified\''));
check('D1 publication states support published pins being switched off without deleting the place', migration1.includes("publication_status IN ('draft', 'published', 'hidden')"));
check('Per-place map visibility is protected, role-gated, audited and uses the existing publication verification guard', worker.includes('async function setAdminPlaceMapVisibility') && worker.includes("if (!canPublish(admin)) fail(403, 'permission_denied', 'Your administrator role cannot change public map visibility.')") && worker.includes("'hide_from_public_map', 'place'") && worker.includes('return publishAdminPlace(env, admin, placeId)') && worker.includes("segments[5] === 'visibility' && segments.length === 6 && method === 'PATCH'"));
check('Published directory and place detail responses are not edge/browser cached after visibility changes', worker.includes("segments[4] === 'places' && segments.length === 5) return publicPlaces(request, env, segments[3])") && worker.includes("'Cache-Control': 'no-store'") && !worker.includes("segments[4] === 'places' && segments.length === 5) return edgeCached"));
check('Admin exposes a real D1-backed per-place Show pin on public map toggle', adminApp.includes('setAdminPlaceMapVisibility(activePlace.id, visible)') && adminApp.includes('Show pin on public map') && adminApp.includes('savingMapVisibility'));
check('Admin preview warns persistently that browser-local changes are not saved to D1', adminApp.includes('LOCAL PREVIEW ONLY.</strong> Saves, pins, categories and publishing stay in this browser.') && adminApp.includes('Nothing here is written to D1'));
check('MapLibre name labels have a configured glyph endpoint and matching served font stack', mapStyle.includes("glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf'") && mapRenderer.includes("'text-font': ['Noto Sans Bold']") && mapRenderer.includes("'text-field': ['get', 'name']"));
check('Public API filters to verified, published places', worker.includes("p.publication_status = 'published'") && worker.includes("p.verification_status = 'verified'") && worker.includes('c.is_public = 1'));
check('Admin category list returns D1 place counts and both active/public states', worker.includes('const ADMIN_CATEGORY_SELECT =') && worker.includes('AS place_count') && worker.includes('mapAdminCategory') && worker.includes('isActive: Boolean(row.is_active), isPublic: Boolean(row.is_public)'));
check('Admin category create, update and reorder endpoints are protected and routed', worker.includes('createAdminCategory(request, env, admin)') && worker.includes('updateAdminCategory(request, env, admin, segments[4])') && worker.includes('reorderAdminCategories(request, env, admin)') && worker.includes("segments[3] === 'categories' && segments.length === 4 && method === 'POST'") && worker.includes("segments[4] === 'order' && segments.length === 5 && method === 'PUT'") && worker.includes("segments.length === 5 && method === 'PATCH'"));
check('Category mutations are restricted to owner/editor roles', worker.includes("Your administrator role cannot manage campus categories") && worker.includes("if (!canEdit(admin)) fail(403, 'permission_denied'"));
check('Category names are checked case-insensitively and category keys remain immutable', worker.includes('lower(label) = lower(?)') && worker.includes('category_key') && worker.includes('category_key_immutable') && worker.includes('const categoryKey = keyCollision ?'));
check('Category creation validates labels, descriptions, icon set, hexadecimal color and order', worker.includes('readCategoryIcon') && worker.includes('readCategoryColor') && worker.includes('readCategorySortOrder') && worker.includes('invalid_category_color') && worker.includes('invalid_category_order'));
check('Category visibility is stored as is_public and hidden categories stay out of public place queries', worker.includes("updates.push(['is_public', isPublic ? 1 : 0])") && worker.includes('c.is_active = 1 AND c.is_public = 1'));
check('Category reordering requires the complete unique campus category list and writes atomically', worker.includes('duplicate_category_order_id') && worker.includes('incomplete_category_order') && worker.includes('await env.DB.batch(statements)') && worker.includes('campus_category_order'));
check('Category creation and edits are written to the campus audit log', worker.includes("'create', 'campus_category'") && worker.includes("'update', 'campus_category'"));
check('Admin Suggestions and Feedback load campus-scoped D1 queues after Access authentication', adminApp.includes('getAdminSuggestions({ limit: 100 })') && adminApp.includes('getAdminReports({ limit: 100 })') && worker.includes('FROM place_suggestions s') && worker.includes('FROM place_reports r') && worker.includes('s.campus_id = ?') && worker.includes('r.campus_id = ?'));
check('Moderation list endpoints validate status, kind, search and bounded pagination filters', worker.includes('function readModerationFilters') && worker.includes('invalid_status') && worker.includes('invalid_kind') && worker.includes('invalid_limit') && worker.includes('invalid_offset') && worker.includes('LIMIT ? OFFSET ?'));
check('Moderation queues expose authoritative status totals and hasMore pagination', worker.includes('counts,') && worker.includes('hasMore: items.length > filters.limit') && adminApp.includes('setSuggestionCounts(suggestionResponse.counts)') && adminApp.includes('setFeedbackCounts(reportResponse.counts') && adminApp.includes('Load more submissions') && adminApp.includes('Load more reports'));
check('Owners and reviewers can decide submissions while editors can prepare new-place drafts', worker.includes("if (!canReview(admin)) fail(403, 'permission_denied', 'Your administrator role cannot review submissions.')") && worker.includes("if (!canEdit(admin)) fail(403, 'permission_denied', 'Your administrator role cannot create campus drafts.')") && adminApp.includes('const canReviewModeration = canReviewPlaces;') && adminApp.includes('const canCreateModerationDraft = canEditPlaces;'));
check('Terminal moderation records cannot be reviewed again and reports cannot be approved as place changes', worker.includes("['approved', 'rejected', 'resolved'].includes(before.status)") && worker.includes("table === 'place_reports' && action === 'approve'"));
check('New-place suggestions require a linked, independently verified D1 draft before approval', worker.includes('new_place_draft_required') && worker.includes('new_place_draft_unverified') && worker.includes('linked_place_verification_status') && adminApp.includes("active.placeVerificationStatus !== 'verified'") && adminApp.includes('Open linked draft in Places'));
check('Announcements use D1 audience targeting and publication timestamps through migration 0006', migration6.includes("ADD COLUMN audience TEXT NOT NULL DEFAULT 'all'") && migration6.includes('ADD COLUMN published_at TEXT') && migration6.includes('idx_announcements_audience_schedule'));
check('Admin announcements list is campus-scoped, searchable, filterable and paginated', worker.includes('async function adminAnnouncements') && worker.includes('campus_id = ?') && worker.includes('invalid_announcement_status') && worker.includes('invalid_limit') && worker.includes('LIMIT ? OFFSET ?'));
check('Announcement create, edit, draft, publish, schedule and archive routes require owner/editor permission', worker.includes('saveAdminAnnouncement(request, env, admin, null)') && worker.includes('saveAdminAnnouncement(request, env, admin, segments[4])') && worker.includes('Your administrator role cannot manage announcements') && worker.includes("'save_draft', 'publish_now', 'schedule', 'archive'"));
check('Public announcements include only due, unexpired records matching the requested audience', worker.includes('async function publicAnnouncements') && worker.includes("status IN ('published', 'scheduled')") && worker.includes('julianday(publish_at) <= julianday') && worker.includes('julianday(expires_at) > julianday') && worker.includes('audience IN'));
check('Public announcement responses omit administrator email and internal audit fields', worker.includes('function mapPublicAnnouncement') && !worker.slice(worker.indexOf('function mapPublicAnnouncement'), worker.indexOf('function readAnnouncementAudience')).includes('createdByEmail') && worker.includes('.map((row) => mapPublicAnnouncement(row))'));
check('Scheduled publications and expirations run through a five-minute Cron Trigger', config.includes('"*/5 * * * *"') && worker.includes('async scheduled(controller: { scheduledTime: number }') && worker.includes('processScheduledAnnouncements(env, controller.scheduledTime'));
check('Announcement scheduler writes audit entries only after a conditional D1 status transition', worker.includes('results[index]?.meta?.changes') && worker.includes('cloudflare-scheduler') && worker.includes('WHERE id = ? AND status = ?'));
check('Typed client and admin UI support announcement CRUD, target audience, expiry and scheduling', ['getAdminAnnouncements(', 'createAdminAnnouncement(', 'updateAdminAnnouncement(', 'getCampusAnnouncements('].every((name) => apiClient.includes(name)) && adminApp.includes('announcementAudience') && adminApp.includes('announcementExpiresAt') && adminApp.includes('datetime-local') && adminApp.includes('Schedule announcement'));
check('Announcement dashboard includes filters, status list, refresh, pagination and role-gated actions', adminApp.includes('announcement-stat-grid') && adminApp.includes('statusFilter') && adminApp.includes('audienceFilter') && adminApp.includes('onRefresh') && adminApp.includes('Load more announcements') && adminApp.includes('disabled={!canManage || saving}'));
check('Announcement previews remain browser-local and do not claim to save preview records to D1', adminApp.includes('preview-only') && adminApp.includes('saved in this browser preview') && adminApp.includes('if (previewMode)') && adminApp.includes('Announcement published in this browser preview.'));
check('Announcement editor uses the Endayesus campus timezone for local scheduling controls', adminApp.includes('Africa/Addis_Ababa') && adminApp.includes('UTC+03:00') && adminApp.includes('toAnnouncementApiDate') && adminApp.includes('fromAnnouncementApiDate'));
check('Announcement UI styling covers desktop and responsive mobile layouts', adminCss.includes('.announcement-stat-grid') && adminCss.includes('.announcement-record') && adminCss.includes('.announcement-filter-row') && adminCss.includes('@media (max-width:760px)'));
check('Administrator identities bind Firebase UID to campus-scoped D1 membership', migration7.includes('auth_subject TEXT') && migration7.includes('idx_admin_members_campus_auth_subject') && worker.includes('getFirebaseIdentity(request, env)') && worker.includes('auth_subject = ?') && worker.includes('identity.uid') && worker.includes('SET last_seen_at = CURRENT_TIMESTAMP'));
check('Administrator directory and activity history are owner-only and campus-scoped', worker.includes('async function adminAdministrators') && worker.includes('requireOwner(admin)') && worker.includes('FROM admin_members m') && worker.includes('WHERE m.campus_id = ?') && worker.includes("entity_type IN ('admin_member', 'admin_invitation')"));
check('Invitations grant only Editor or Reviewer and expire after seven days', worker.includes("body.role !== 'editor' && body.role !== 'reviewer'") && worker.includes('7 * 24 * 60 * 60 * 1000') && worker.includes('Owner access cannot be granted by invitation'));
check('Invitation tokens are cryptographically random and only SHA-256 hashes are stored', worker.includes('crypto.getRandomValues(new Uint8Array(32))') && worker.includes('const tokenHash = await sha256Hex(token)') && worker.includes('token_hash') && worker.includes("inviteUrl.searchParams.set('invite', token)"));
check('Invitation acceptance requires matching Access email, valid unexpired token and invited membership', worker.includes('acceptAdminInvitation(request, env)') && worker.includes('identity.email, tokenHash') && worker.includes("status = 'invited'") && worker.includes('invitation_identity_mismatch') && worker.includes('julianday(expires_at) > julianday'));
check('Invitation consumption rechecks eligible membership in the guarded D1 update', worker.includes("AND m.role = ? AND m.status = 'invited'") && worker.includes('(m.auth_subject IS NULL OR m.auth_subject = ?)'));
check('Membership changes prevent self-editing, owner-role changes and unbound account reactivation', worker.includes('cannot_change_own_membership') && worker.includes('owner_membership_locked') && worker.includes('administrator_identity_not_bound'));
check('Pending invitation can be revoked or safely reissued and successful actions are audited', worker.includes('revokeAdminInvitation') && worker.includes('UPDATE admin_invitations SET revoked_at') && worker.includes("'revoke_invitation'") && worker.includes("'role_change'"));
check('Database prevents duplicate Access subjects and removal of the final active owner', migration7.includes('UNIQUE INDEX IF NOT EXISTS idx_admin_members_campus_auth_subject') && migration7.includes('admin_members_prevent_last_owner_update'));
check('Owner account listing exposes only a boolean identity-bound state, never the raw Access subject', worker.includes('identityBound: Boolean(row.auth_subject)') && worker.includes('m.auth_subject') && !worker.slice(worker.indexOf('function mapAdminMember'), worker.indexOf('async function adminAdministrators')).includes('authSubject: row.auth_subject') && apiClient.includes('identityBound: boolean'));
check('Account UI uses fixed roles and accurately describes Firebase-managed sign-in', adminApp.includes('Roles define fixed permissions') && adminApp.includes('Firebase Authentication manages administrator sign-in and password recovery') && adminApp.includes('ARID does not store administrator passwords') && !adminApp.includes('Two-step verification On'));
check('Invitation acceptance endpoint is documented as an Access-protected route', docs.includes('/api/v1/admin-invitations/accept') && docs.includes('invited email') && docs.includes('Access allow policy'));

check('New-place draft creation is idempotently linked to one same-campus place and remains unpublished', migration5.includes('idx_places_one_draft_per_suggestion') && migration5.includes('places_suggestion_tenant_guard_insert') && migration5.includes('places_suggestion_tenant_guard_update') && worker.includes("'draft', 'needs_review'"));
check('Moderation decisions write audit rows only after a successful guarded state transition', worker.includes("WHERE changes() > 0") && worker.includes("'review', ?, ?, ?, ?") && worker.includes('audit_write_failed'));
check('Correction approval records the decision without directly editing published place content', adminApp.includes('Approving a correction records the decision') && worker.includes("'place_suggestion'"));
check('Preview-only moderation actions remain browser-local and are clearly distinguished from D1', adminApp.includes('if (previewMode)') && adminApp.includes('in local preview') && adminApp.includes("saveLocal('arid.admin.suggestions.v1'"));
check('Security documentation records moderation roles, audit, verification and preview-only boundaries', docs.includes('Suggestions and feedback moderation') && docs.includes('cannot be approved until its linked draft has been independently verified') && docs.includes('never silently overwrite public place information'));

check('Admin API client provides typed create, update and reorder category methods', ['createAdminCategory', 'updateAdminCategory', 'reorderAdminCategories'].every((name) => apiClient.includes(`function ${name}(`)) && apiClient.includes('interface AdminCategoryInput') && apiClient.includes('placeCount?: number'));
check('Categories UI loads database counts and supports create/edit/visibility/reorder through D1', adminApp.includes('category.placeCount ??') && adminApp.includes('createAdminCategory(') && adminApp.includes('updateAdminCategory(') && adminApp.includes('reorderAdminCategories(') && adminApp.includes('refreshCategoryList'));
check('Categories UI keeps category keys stable and explains hide behavior without deleting places', adminApp.includes('Permanent category key') && adminApp.includes('Hiding this category also hides its places') && adminApp.includes('Existing place records are retained'));
check('Categories UI provides responsive order controls and permission-aware editing', adminApp.includes('category-order-actions') && adminApp.includes('canManage={canManageCategories}') && adminApp.includes('disabled={!canManage || saving'));
check('Categories, Announcements and Administrators are removed from the global preview-only notice when connected to D1', adminApp.includes("!['places', 'map', 'categories', 'suggestions', 'feedback', 'announcements', 'administrators'].includes(page)"));
check('Admin API verifies Firebase ID tokens with trusted project, issuer and audience', worker.includes('jwtVerify(match[1], firebaseJwks') && worker.includes('https://securetoken.google.com/') && worker.includes('audience: projectId') && worker.includes("algorithms: ['RS256']") && worker.includes('claims.email_verified !== true'));
check('Admin API also checks active D1 membership and role', worker.includes("status = 'active'") && worker.includes('canEdit(admin)') && worker.includes('canReview(admin)') && worker.includes('canPublish(admin)'));
check('Public submissions require server-side Turnstile verification', worker.includes('challenges.cloudflare.com/turnstile/v0/siteverify') && worker.includes('submission_protection_not_configured'));
check('Public submission configuration returns only a site key and enabled state without exposing secrets', worker.includes("segments[2] === 'public' && segments[3] === 'submission-config'") && worker.includes('turnstileSiteKey: enabled ? siteKey : null') && worker.includes("'Cache-Control': 'no-store'") && worker.includes('env.TURNSTILE_SECRET?.trim()') && worker.includes('(env.RATE_LIMIT_HMAC_SECRET?.trim().length ?? 0) >= 32'));
check('Server routes public suggestions and reports to the validated D1 submission handlers', worker.includes("segments[2] === 'suggestions' && segments.length === 3 && method === 'POST' && return createSuggestion") || (worker.includes('return createSuggestion(request, env)') && worker.includes('return createReport(request, env)')));
check('Turnstile Siteverify validates success, hostname and endpoint-specific action', worker.includes('result.hostname !== expectedHost') && worker.includes('result.action !== expectedAction') && worker.includes("'campus_suggestion'") && worker.includes("'campus_report'"));
check('Public submission client exposes typed availability and submit helpers', apiClient.includes('interface PublicSubmissionConfig') && apiClient.includes('getPublicSubmissionConfig') && apiClient.includes('submitCampusSuggestion') && apiClient.includes('submitCampusReport'));
check('Public Turnstile site key is documented as public while secret and HMAC remain private', read('.dev.vars.example').includes('TURNSTILE_SITE_KEY=YOUR_TURNSTILE_SITE_KEY') && read('.dev.vars.example').includes('TURNSTILE_SECRET=') && read('.dev.vars.example').includes('RATE_LIMIT_HMAC_SECRET='));
check('Submission rate limits store an HMAC digest rather than raw IP', worker.includes('RATE_LIMIT_HMAC_SECRET') && worker.includes("name: 'HMAC'") && migration1.includes('IP addresses are never stored'));
check('R2 uploads enforce image types, byte size, file signatures and per-place count limits', worker.includes('8 * 1024 * 1024') && worker.includes('matchesImageSignature') && worker.includes("'image/webp'") && worker.includes('photo_limit_reached'));
check('New photo uploads are private and enter the pending-review lifecycle', worker.includes("'private', ?, 'pending', CURRENT_TIMESTAMP") && migration1.includes("visibility TEXT NOT NULL DEFAULT 'private'") && migration1.includes("permission_status TEXT NOT NULL DEFAULT 'unknown'") && migration4.includes("review_status TEXT NOT NULL DEFAULT 'pending'"));
check('Photo list, metadata, ordering, review and delete endpoints are protected and routed', ["segments[5] === 'photos'", 'adminPlacePhotos(env, admin, segments[4])', 'uploadPlacePhoto(request, env, admin, segments[4])', 'reorderAdminPlacePhotos(request, env, admin, segments[4])', 'updateAdminPlacePhoto(request, env, admin, segments[4], segments[6])', 'reviewAdminPlacePhoto(request, env, admin, segments[4], segments[6])', 'deleteAdminPlacePhoto(env, admin, segments[4], segments[6])'].every((part) => worker.includes(part)));
check('Photo publication requires reviewer role, explicit permission confirmation, source and alt text', worker.includes('if (!canReview(admin))') && worker.includes('body.confirmPermission !== true') && worker.includes('photo.alt_text?.trim()') && worker.includes('photo.source_note?.trim()') && worker.includes('photo.permission_note?.trim()'));
check('Photo publication guard requires an approved review on a published verified place', migration4.includes("NEW.review_status <> 'approved'") && migration4.includes('NEW.permission_note IS NULL') && migration4.includes('NEW.source_note IS NULL') && migration4.includes('NEW.alt_text IS NULL') && migration4.includes("p.publication_status = 'published'") && migration4.includes("p.verification_status = 'verified'"));
check('Only one active cover photo is allowed for each place', migration4.includes('idx_place_photos_one_active_cover_per_place') && migration4.includes('WHERE is_cover = 1 AND deleted_at IS NULL'));
check('Photo changes reset visibility and review state until reviewed again', worker.includes("fields.push(\"visibility = 'private'\", \"review_status = 'pending'\"") && worker.includes("review_status = 'approved'"));
check('Photo deletion makes the record private first and supports retryable R2 cleanup', worker.includes('storage_cleanup_pending = 1') && worker.includes('storageCleanupPending: true') && worker.includes('deleted: false'));
check('Public media refuses private, unreviewed or soft-deleted photos', worker.includes("photo.visibility !== 'public'") && worker.includes("photo.review_status !== 'approved'") && worker.includes('photo.photo_deleted_at !== null'));
check('Private admin photo previews require matching administrator campus and no-store caching', worker.includes('photo.campus_id !== campusId') && worker.includes("'Cache-Control': isPublic ? 'public, max-age=300' : 'private, no-store'") && worker.includes('ETag: object.httpEtag'));
check('Admin Photos UI supports private R2 upload, metadata, ordering, cover, review and removal', adminApp.includes('getAdminPlacePhotos(activePlace.id)') && adminApp.includes('uploadAdminPlacePhoto(activePlace.id, file)') && adminApp.includes('savePhotoMetadata') && adminApp.includes('reorderAdminPlacePhotos') && adminApp.includes('reviewAdminPlacePhoto') && adminApp.includes('deleteAdminPlacePhoto'));
check('Owner/editor photo approval saves current evidence before the reviewer decision', adminApp.includes("decision === 'publish' && canEdit && !(await save())"));
check('Photo upload UI warns that GPS/EXIF metadata is not stripped automatically', adminApp.includes('Remove unnecessary GPS/EXIF metadata before upload') && read('docs/cloudflare/PHOTO_MANAGEMENT.md').includes('does not resize images, generate thumbnails, strip EXIF'));
check('Photo upload UI constrains types, file sizes, batch size and remaining slots', adminApp.includes("'image/jpeg', 'image/png', 'image/webp', 'image/avif'") && adminApp.includes('8 * 1024 * 1024') && adminApp.includes('slice(0, Math.min(10, remainingSlots))'));
check('Photo previews do not expose R2 storage keys to the admin client', worker.includes('url: `/api/v1/admin/media/${row.id}`') && !worker.slice(worker.indexOf('function mapAdminPhoto'), worker.indexOf('const ADMIN_PHOTO_SELECT')).includes('storageKey: row.storage_key'));
check('Admin API client provides typed photo list, upload, metadata, reorder, review and delete helpers', ['getAdminPlacePhotos', 'uploadAdminPlacePhoto', 'updateAdminPlacePhoto', 'reorderAdminPlacePhotos', 'reviewAdminPlacePhoto', 'deleteAdminPlacePhoto'].every((name) => apiClient.includes(`function ${name}(`)));
check('Public details expose only independently verified hours, entrances, floors and aliases', worker.includes('AND is_verified = 1 ORDER BY sort_order, floor_number') && worker.includes('AND is_verified = 1 AND is_public = 1 ORDER BY is_main DESC') && worker.includes('AND is_verified = 1 ORDER BY weekday') && worker.includes('AND is_searchable = 1 AND is_verified = 1'));
check('Private administrator photo previews are restricted to the administrator campus', worker.includes('adminMedia(env, segments[4], admin.campus_id)') && worker.includes('photo.campus_id !== campusId'));
check('Place edits invalidate earlier verification and public publication', worker.includes("updates.push(['verification_status', 'needs_review'], ['publication_status', 'draft']") && worker.includes('coordinateSource') && worker.includes('before.coordinate_source?.trim()'));
check('Editing a published place resets it to draft and requires re-verification', worker.includes("updates.push(['verification_status', 'needs_review'], ['publication_status', 'draft']") && migration1.includes('NEW.coordinate_source IS NULL'));
check('Public and administrator API client helpers are provided', apiClient.includes('getCampusPlaces') && apiClient.includes('getAdminSession') && apiClient.includes('getAdminCategories') && apiClient.includes('createAdminPlace') && apiClient.includes('uploadAdminPlacePhoto'));
const publicPlaceMapper = worker.slice(worker.indexOf('function mapPlace'), worker.indexOf('async function edgeCached'));
check('Child-record counts are added only to protected admin place listings', worker.includes('AS photo_count') && worker.includes('AS entrance_count') && worker.includes('AS opening_hours_count') && worker.includes('photoCount: row.photo_count') && !publicPlaceMapper.includes('photoCount'));
check('Admin place list exposes aggregate counts without public photo object metadata', worker.includes('map((row) => ({ ...mapPlace(row), photoCount: row.photo_count') && worker.includes('async function adminPlaces'));
const adminPlaceSelect = worker.match(/const ADMIN_PLACE_SELECT = `([\s\S]*?)`;/)?.[1] ?? '';
check('Admin place list query includes photo, entrance and opening-hours totals', ['AS photo_count', 'AS entrance_count', 'AS opening_hours_count'].every((value) => adminPlaceSelect.includes(value)));
check('Secrets are excluded from Git and an example file is provided', read('.gitignore').includes('.dev.vars') && fs.existsSync(path.join(root, '.dev.vars.example')));
check('Setup docs distinguish local migration from remote migration and Access setup', docs.includes('--local') && docs.includes('--remote') && docs.includes('Cloudflare Access'));

const structureHandler = worker.slice(worker.indexOf('async function saveAdminPlaceStructure'), worker.indexOf('async function saveAdminOpeningHours'));
const hoursHandler = worker.slice(worker.indexOf('async function saveAdminOpeningHours'), worker.indexOf('async function verifyAdminPlaceStructure'));
const structureVerifyHandler = worker.slice(worker.indexOf('async function verifyAdminPlaceStructure'), worker.indexOf('async function verifyAdminPlaceOpeningHours'));
const hoursVerifyHandler = worker.slice(worker.indexOf('async function verifyAdminPlaceOpeningHours'), worker.indexOf('async function verifyAdminPlace('));
check('Protected admin detail, structure and weekly-hours endpoints are routed', worker.includes("segments[5] === 'details'") && worker.includes("segments[5] === 'structure'") && worker.includes("segments[5] === 'opening-hours'") && worker.includes("segments[6] === 'verify'"));
check('Floors and entrances are editable by owner/editor only', structureHandler.includes("if (!canEdit(admin)) fail(403, 'permission_denied'") && structureHandler.includes('requireAdminPlace(env, admin, placeId)'));
check('Weekly opening hours are editable by owner/editor only', hoursHandler.includes("if (!canEdit(admin)) fail(403, 'permission_denied'") && hoursHandler.includes('requireAdminPlace(env, admin, placeId)'));
check('Structure and hours verification is limited to owner/reviewer roles', structureVerifyHandler.includes('if (!canReview(admin))') && hoursVerifyHandler.includes('if (!canReview(admin))'));
check('Child-record saves reject duplicate IDs and duplicate floor codes', structureHandler.includes('duplicate_floor_id') && structureHandler.includes('duplicate_entrance_id') && structureHandler.includes('duplicate_floor_code') && hoursHandler.includes('duplicate_opening_hours_id'));
check('Floor and entrance record counts and floor-number bounds are validated', structureHandler.includes("readInputArray(body.floors, 'floors', 25)") && structureHandler.includes("readInputArray(body.entrances, 'entrances', 40)") && worker.includes('number < -20 || number > 200'));
check('Entrance coordinates must be paired, in range and have provenance', structureHandler.includes('invalid_entrance_coordinates') && structureHandler.includes('entrance_coordinate_source_required') && structureHandler.includes('optionalCoordinate(item.latitude') && structureHandler.includes('optionalCoordinate(item.longitude'));
check('Entrance visibility is private by default and only one main entrance is permitted', structureHandler.includes("readOptionalBoolean(item.isPublic, 'isPublic', false)") && structureHandler.includes('multiple_main_entrances'));
check('Existing floor codes can be safely exchanged in one save operation', structureHandler.includes('temporaryCode') && structureHandler.includes('UPDATE place_floors SET floor_code = ?'));
check('Floor and entrance removal is blocked when referenced by navigation nodes', structureHandler.includes('floor_in_use') && structureHandler.includes('entrance_in_use') && structureHandler.includes('navigation_nodes WHERE floor_id') && structureHandler.includes('navigation_nodes WHERE entrance_id'));
check('Weekly hours validate weekday, 24-hour times and same-day intervals', hoursHandler.includes('weekday < 0 || weekday > 6') && worker.includes("!/^([01]\\d|2[0-3]):[0-5]\\d$/") && hoursHandler.includes('invalid_opening_interval'));
check('Weekly hours reject closed-day conflicts and overlapping periods including nested periods', hoursHandler.includes('conflicting_day_hours') && hoursHandler.includes('overlapping_opening_hours') && hoursHandler.includes('let latestClosingTime') && hoursHandler.includes('if (closes > latestClosingTime)'));
check('Child detail verification requires a source note for every saved record', structureVerifyHandler.includes('missing_source') && structureVerifyHandler.includes('source_notes_required') && hoursVerifyHandler.includes('missing_source') && hoursVerifyHandler.includes('source_notes_required'));
check('Child edits reset verification and parent publication to draft', structureHandler.includes("is_verified = 0") && hoursHandler.includes("is_verified = 0") && structureHandler.includes("verification_status = 'needs_review', publication_status = 'draft'") && hoursHandler.includes("verification_status = 'needs_review', publication_status = 'draft'"));
check('Publishing is blocked while any floor, entrance or hours record remains unverified', worker.includes('pending_floors') && worker.includes('pending_entrances') && worker.includes('pending_hours') && worker.includes('place_details_need_verification'));
check('Typed frontend API helpers cover detail loading, saving and separate review actions', ['getAdminPlaceDetails', 'saveAdminPlaceStructure', 'verifyAdminPlaceStructure', 'saveAdminOpeningHours', 'verifyAdminOpeningHours'].every((name) => apiClient.includes(`function ${name}(`)));
check('Admin UI loads live child details and uses D1 save/review APIs', adminApp.includes('getAdminPlaceDetails(activePlace.id)') && adminApp.includes('saveAdminPlaceStructure(activePlace.id') && adminApp.includes('saveAdminOpeningHours(activePlace.id') && adminApp.includes('verifyAdminPlaceStructure(activePlace.id)') && adminApp.includes('verifyAdminOpeningHours(activePlace.id)'));
check('Admin UI clearly separates local preview persistence from live D1 saves', adminApp.includes('arid.admin.place-details.v1.') && adminApp.includes('saved in this browser preview only') && adminApp.includes('saved to D1'));
check('Weekly-hours UI distinguishes not-recorded from closed and supports multiple periods', adminApp.includes('Not recorded') && adminApp.includes('Closed all day') && adminApp.includes('Add time period') && adminApp.includes('Mark closed'));
check('Floor and entrance UI records provenance, privacy and accessibility details', adminApp.includes('Source / evidence note') && adminApp.includes('Show in public place details') && adminApp.includes('Step-free access') && adminApp.includes('Coordinate source'));
check('Child-record editor controls respect edit and reviewer permissions', adminApp.includes('canEdit={canEditPlaces}') && adminApp.includes('canReview={canReviewPlaces}') && adminApp.includes('Verify floors and entrances') && adminApp.includes('Verify opening hours'));
check('Hours and structure forms have responsive card and control styling', adminCss.includes('.hours-day-card') && adminCss.includes('.structure-record-card') && adminCss.includes('.hours-time-row') && adminCss.includes('@media (max-width:760px)'));

const python = String.raw`
import sqlite3, sys, datetime
conn = sqlite3.connect(':memory:')
conn.execute('PRAGMA foreign_keys = ON')
for filename in sys.argv[1:8]:
    with open(filename, 'r', encoding='utf-8') as source:
        conn.executescript(source.read())
admin_place_select = sys.argv[8]
expected = {'campuses','campus_categories','user_profiles','admin_members','admin_invitations','places','campus_boundaries','place_geometries','place_floors','place_entrances','place_opening_hours','place_opening_exceptions','place_opening_exception_periods','place_photos','saved_places','place_suggestions','place_reports','campus_announcements','campus_settings','submission_rate_limits','audit_logs','place_aliases','navigation_nodes','navigation_paths'}
actual = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
missing = expected - actual
assert not missing, f'missing tables: {sorted(missing)}'
campus = conn.execute("SELECT id, slug FROM campuses WHERE slug='endayesus-campus'").fetchone()
assert campus and campus[0] == 'campus_endayesus'
# Administrator identity and last-owner safeguards.
conn.execute("INSERT INTO admin_members (id,campus_id,email,display_name,role,status,auth_subject) VALUES ('owner-one','campus_endayesus','owner-one@example.test','Owner One','owner','active','access-subject-one')")
try:
    conn.execute("INSERT INTO admin_members (id,campus_id,email,display_name,role,status,auth_subject) VALUES ('duplicate-subject','campus_endayesus','duplicate@example.test','Duplicate','reviewer','active','access-subject-one')")
    raise AssertionError('duplicate Cloudflare Access subject was accepted within one campus')
except sqlite3.IntegrityError:
    pass
try:
    conn.execute("UPDATE admin_members SET status='suspended' WHERE id='owner-one'")
    raise AssertionError('the last active owner could be suspended')
except sqlite3.IntegrityError:
    pass
conn.execute("INSERT INTO admin_members (id,campus_id,email,display_name,role,status,auth_subject) VALUES ('owner-two','campus_endayesus','owner-two@example.test','Owner Two','owner','active','access-subject-two')")
conn.execute("UPDATE admin_members SET status='suspended' WHERE id='owner-one'")
try:
    conn.execute("UPDATE admin_members SET role='reviewer' WHERE id='owner-two'")
    raise AssertionError('the final active owner could be demoted')
except sqlite3.IntegrityError:
    pass
# Only one unaccepted, unrevoked invitation per campus/email may exist.
conn.execute("INSERT INTO admin_invitations (id,campus_id,email,role,token_hash,invited_by_admin_id,expires_at) VALUES ('invite-one','campus_endayesus','staff@example.test','editor','hash-one','owner-two','2099-01-01T00:00:00Z')")
try:
    conn.execute("INSERT INTO admin_invitations (id,campus_id,email,role,token_hash,invited_by_admin_id,expires_at) VALUES ('invite-two','campus_endayesus','staff@example.test','reviewer','hash-two','owner-two','2099-01-01T00:00:00Z')")
    raise AssertionError('duplicate pending invitation was accepted')
except sqlite3.IntegrityError:
    pass
conn.execute("UPDATE admin_invitations SET revoked_at=CURRENT_TIMESTAMP WHERE id='invite-one'")
conn.execute("INSERT INTO admin_invitations (id,campus_id,email,role,token_hash,invited_by_admin_id,expires_at) VALUES ('invite-two','campus_endayesus','staff@example.test','reviewer','hash-two','owner-two','2099-01-01T00:00:00Z')")
categories = {row[0] for row in conn.execute('SELECT category_key FROM campus_categories WHERE campus_id=?', (campus[0],))}
assert categories == {'building','office','facility','department','service'}, categories
assert conn.execute('SELECT COUNT(*) FROM places').fetchone()[0] == 0, 'seed must not invent places'
# The schema must reject cross-campus categories and parent references.
conn.execute("INSERT INTO campuses (id,slug,name) VALUES ('campus_other','other-campus','Other Campus')")
conn.execute("INSERT INTO campus_categories (id,campus_id,category_key,label) VALUES ('other_building','campus_other','building','Buildings')")
try:
    conn.execute("INSERT INTO places (id,campus_id,category_id,slug,name) VALUES ('cross','campus_other','category_building','cross','Cross Campus')")
    raise AssertionError('cross-campus category was accepted')
except sqlite3.IntegrityError:
    pass
try:
    conn.execute("INSERT INTO places (id,campus_id,category_id,slug,name,publication_status,verification_status) VALUES ('bad','campus_endayesus','category_building','bad','Bad Place','published','unverified')")
    raise AssertionError('publication guard did not reject unverified place')
except sqlite3.IntegrityError:
    pass
conn.execute("INSERT INTO places (id,campus_id,category_id,slug,name) VALUES ('good','campus_endayesus','category_building','good','Verified Test Place')")
try:
    conn.execute("INSERT INTO places (id,campus_id,category_id,parent_place_id,slug,name) VALUES ('cross-parent','campus_other','other_building','good','cross-parent','Cross Parent')")
    raise AssertionError('cross-campus parent was accepted')
except sqlite3.IntegrityError:
    pass
try:
    conn.execute("UPDATE places SET verification_status='verified', publication_status='published' WHERE id='good'")
    raise AssertionError('publication guard did not reject place without coordinates')
except sqlite3.IntegrityError:
    pass
conn.execute("UPDATE places SET verification_status='verified', verified_at=CURRENT_TIMESTAMP, verified_by_email='reviewer@example.test', coordinate_source='Phone GPS observation', latitude=13.5, longitude=39.5 WHERE id='good'")
conn.execute("UPDATE places SET publication_status='published' WHERE id='good'")
assert conn.execute("SELECT publication_status FROM places WHERE id='good'").fetchone()[0] == 'published'
# Editing provenance or reviewer metadata must not leave an approved place published.
try:
    conn.execute("UPDATE places SET coordinate_source=NULL WHERE id='good'")
    raise AssertionError('published place lost coordinate provenance')
except sqlite3.IntegrityError:
    pass
# Child records remain unverified by default and are hidden until a reviewer approves them.
conn.execute("INSERT INTO place_floors (id,place_id,floor_code,floor_name) VALUES ('floor-1','good','G','Ground Floor')")
assert conn.execute("SELECT is_verified FROM place_floors WHERE id='floor-1'").fetchone()[0] == 0
conn.execute("INSERT INTO place_opening_hours (id,place_id,weekday,opens_at,closes_at) VALUES ('hours-1','good',1,'08:00','17:00')")
assert conn.execute("SELECT is_verified FROM place_opening_hours WHERE id='hours-1'").fetchone()[0] == 0
try:
    conn.execute("INSERT INTO place_entrances (id,place_id,name,is_public) VALUES ('entrance-bad','good','Unverified entrance',1)")
    raise AssertionError('unverified entrance was made public')
except sqlite3.IntegrityError:
    pass
conn.execute("INSERT INTO place_entrances (id,place_id,name,is_main,is_public,is_verified,verified_at,verified_by_email) VALUES ('entrance-good','good','Main entrance',1,1,1,CURRENT_TIMESTAMP,'reviewer@example.test')")
# A photo needs written publication permission, reviewer metadata, alt text and a public parent.
try:
    conn.execute("INSERT INTO place_photos (id,place_id,storage_key,mime_type,file_size,caption,alt_text,visibility,permission_status,reviewed_by_email,reviewed_at) VALUES ('photo-no-permission','good','no-permission.jpg','image/jpeg',100,'Library','Library entrance','public','unknown','reviewer@example.test',CURRENT_TIMESTAMP)")
    raise AssertionError('photo without confirmed permission was made public')
except sqlite3.IntegrityError:
    pass
conn.execute("INSERT INTO place_photos (id,place_id,storage_key,mime_type,file_size,caption,alt_text,source_note,permission_note,review_status,visibility,permission_status,reviewed_by_email,reviewed_at) VALUES ('photo-approved','good','approved.jpg','image/jpeg',100,'Library','Main library entrance','Campus media office source log','Written permission recorded in the campus image register','approved','public','confirmed','reviewer@example.test',CURRENT_TIMESTAMP)")
admin_query = admin_place_select + ' WHERE p.id = ? AND p.campus_id = ? AND p.deleted_at IS NULL LIMIT 1'
admin_cursor = conn.execute(admin_query, ('good', 'campus_endayesus'))
admin_row = dict(zip([column[0] for column in admin_cursor.description], admin_cursor.fetchone()))
assert (admin_row['photo_count'], admin_row['entrance_count'], admin_row['opening_hours_count']) == (1, 1, 1), {key: admin_row[key] for key in ('photo_count', 'entrance_count', 'opening_hours_count')}
# Uploaded photos start private and pending review, with cleanup not pending.
conn.execute("INSERT INTO place_photos (id,place_id,storage_key,mime_type,file_size,updated_at) VALUES ('photo-private','good','private.jpg','image/jpeg',100,CURRENT_TIMESTAMP)")
private_photo = conn.execute("SELECT visibility,review_status,storage_cleanup_pending,updated_at FROM place_photos WHERE id='photo-private'").fetchone()
assert private_photo[0:3] == ('private','pending',0), private_photo
assert private_photo[3], private_photo
# A photo cannot be approved for public display without every evidence field.
for label, fields in [('missing source', 'source_note'), ('missing permission evidence', 'permission_note')]:
    values = { 'source_note': 'Source recorded', 'permission_note': 'Permission recorded' }
    values[fields] = None
    try:
        conn.execute("INSERT INTO place_photos (id,place_id,storage_key,mime_type,file_size,alt_text,source_note,permission_note,review_status,visibility,permission_status,reviewed_by_email,reviewed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)", (f'photo-{fields}', 'good', f'{fields}.jpg', 'image/jpeg', 100, 'Campus building exterior', values['source_note'], values['permission_note'], 'approved', 'public', 'confirmed', 'reviewer@example.test'))
        raise AssertionError(f'public photo without {label} was accepted')
    except sqlite3.IntegrityError:
        pass
# The database allows exactly one active cover photo per place.
conn.execute("UPDATE place_photos SET is_cover=1 WHERE id='photo-approved'")
try:
    conn.execute("UPDATE place_photos SET is_cover=1 WHERE id='photo-private'")
    raise AssertionError('second active cover photo was accepted')
except sqlite3.IntegrityError:
    pass
# Soft-deleted photos are excluded from the protected admin aggregate count.
conn.execute("UPDATE place_photos SET visibility='private',is_cover=0,deleted_at=CURRENT_TIMESTAMP WHERE id='photo-private'")
admin_cursor = conn.execute(admin_query, ('good', 'campus_endayesus'))
admin_row = dict(zip([column[0] for column in admin_cursor.description], admin_cursor.fetchone()))
assert admin_row['photo_count'] == 1, admin_row['photo_count']
# Floor codes are unique per place and child records begin unverified.
try:
    conn.execute("INSERT INTO place_floors (id,place_id,floor_code,floor_name) VALUES ('floor-duplicate','good','G','Duplicate Ground')")
    raise AssertionError('duplicate floor code was accepted')
except sqlite3.IntegrityError:
    pass
# Entrance coordinates must be complete pairs; privacy defaults closed.
try:
    conn.execute("INSERT INTO place_entrances (id,place_id,name,latitude) VALUES ('entrance-pair-bad','good','Bad coordinate pair',13.5)")
    raise AssertionError('entrance with only one coordinate was accepted')
except sqlite3.IntegrityError:
    pass
conn.execute("INSERT INTO place_entrances (id,place_id,floor_id,name) VALUES ('entrance-child','good','floor-1','Ground floor entrance')")
entrance_defaults = conn.execute("SELECT is_public,is_verified FROM place_entrances WHERE id='entrance-child'").fetchone()
assert entrance_defaults == (0, 0), entrance_defaults
# An explicitly closed weekday can be recorded without opening intervals.
conn.execute("INSERT INTO place_opening_hours (id,place_id,weekday,is_closed) VALUES ('hours-closed','good',0,1)")
assert conn.execute("SELECT is_verified FROM place_opening_hours WHERE id='hours-closed'").fetchone()[0] == 0
# Reviewer metadata is required when a child record is marked verified.
try:
    conn.execute("UPDATE place_entrances SET is_verified=1 WHERE id='entrance-child'")
    raise AssertionError('entrance was verified without reviewer metadata')
except sqlite3.IntegrityError:
    pass
conn.execute("UPDATE place_entrances SET is_verified=1, verified_at=CURRENT_TIMESTAMP, verified_by_email='reviewer@example.test' WHERE id='entrance-child'")
assert conn.execute("SELECT is_verified FROM place_entrances WHERE id='entrance-child'").fetchone()[0] == 1

conn.execute("INSERT INTO place_aliases (id,place_id,alias,language_code,alias_type,is_verified,verified_at,verified_by_email) VALUES ('alias-1','good','Local Library Name','ti','local_name',1,CURRENT_TIMESTAMP,'reviewer@example.test')")
assert conn.execute("SELECT alias FROM place_aliases WHERE place_id='good' AND is_searchable=1 AND is_verified=1").fetchone()[0] == 'Local Library Name'
# Private categories cannot be published.
conn.execute("INSERT INTO campus_categories (id,campus_id,category_key,label,is_public) VALUES ('private_cat','campus_endayesus','private','Private',0)")
conn.execute("INSERT INTO places (id,campus_id,category_id,slug,name,latitude,longitude,verification_status) VALUES ('private-place','campus_endayesus','private_cat','private-place','Private Place',13.5,39.5,'verified')")
try:
    conn.execute("UPDATE places SET publication_status='published' WHERE id='private-place'")
    raise AssertionError('private category place was published')
except sqlite3.IntegrityError:
    pass
# An unreviewed photo with no permission evidence cannot be made public by direct SQL update.
conn.execute("INSERT INTO place_photos (id,place_id,storage_key,mime_type,file_size,alt_text,source_note,permission_note) VALUES ('photo-pending','good','pending.jpg','image/jpeg',100,'A building exterior','Source supplied','Permission supplied')")
try:
    conn.execute("UPDATE place_photos SET visibility='public',permission_status='confirmed' WHERE id='photo-pending'")
    raise AssertionError('unreviewed photo was made public')
except sqlite3.IntegrityError:
    pass
# A public photo must carry alt text.
try:
    conn.execute("INSERT INTO place_photos (id,place_id,storage_key,mime_type,file_size,visibility) VALUES ('photo-bad','good','bad.jpg','image/jpeg',100,'public')")
    raise AssertionError('public photo without alt text was accepted')
except sqlite3.IntegrityError:
    pass
# A public route can only connect verified, public nodes in its own campus.
conn.execute("INSERT INTO navigation_nodes (id,campus_id,node_type,latitude,longitude,is_verified,is_public,verified_at,verified_by_email) VALUES ('node-a','campus_endayesus','entrance',13.5,39.5,1,1,CURRENT_TIMESTAMP,'reviewer@example.test')")
conn.execute("INSERT INTO navigation_nodes (id,campus_id,node_type,latitude,longitude,is_verified,is_public,verified_at,verified_by_email) VALUES ('node-b','campus_endayesus','intersection',13.51,39.51,1,1,CURRENT_TIMESTAMP,'reviewer@example.test')")
conn.execute("INSERT INTO navigation_nodes (id,campus_id,node_type,latitude,longitude,is_verified,is_public) VALUES ('node-unverified','campus_endayesus','intersection',13.515,39.515,0,1)")
conn.execute("INSERT INTO navigation_nodes (id,campus_id,node_type,latitude,longitude,is_verified,is_public,verified_at,verified_by_email) VALUES ('node-other','campus_other','intersection',13.52,39.52,1,1,CURRENT_TIMESTAMP,'reviewer@example.test')")
try:
    conn.execute("INSERT INTO navigation_paths (id,campus_id,from_node_id,to_node_id,path_type,geometry_json,is_verified,is_public,verified_at,verified_by_email) VALUES ('bad-path','campus_endayesus','node-a','node-other','walkway','{\"type\":\"LineString\",\"coordinates\":[[39.5,13.5],[39.52,13.52]]}',1,1,CURRENT_TIMESTAMP,'reviewer@example.test')")
    raise AssertionError('cross-campus route was accepted')
except sqlite3.IntegrityError:
    pass
try:
    conn.execute("INSERT INTO navigation_paths (id,campus_id,from_node_id,to_node_id,path_type,geometry_json,is_verified,is_public,verified_at,verified_by_email) VALUES ('bad-unverified-path','campus_endayesus','node-a','node-unverified','walkway','{\"type\":\"LineString\",\"coordinates\":[[39.5,13.5],[39.515,13.515]]}',1,1,CURRENT_TIMESTAMP,'reviewer@example.test')")
    raise AssertionError('public path with an unverified endpoint was accepted')
except sqlite3.IntegrityError:
    pass
conn.execute("INSERT INTO navigation_paths (id,campus_id,from_node_id,to_node_id,path_type,geometry_json,is_verified,is_public,verified_at,verified_by_email) VALUES ('path-ok','campus_endayesus','node-a','node-b','walkway','{\"type\":\"LineString\",\"coordinates\":[[39.5,13.5],[39.51,13.51]]}',1,1,CURRENT_TIMESTAMP,'reviewer@example.test')")
assert conn.execute("SELECT COUNT(*) FROM navigation_paths WHERE is_verified=1 AND is_public=1").fetchone()[0] == 1
# A verified entrance/floor requires reviewer metadata; a public nav node cannot use an unverified entrance.
try:
    conn.execute("UPDATE place_floors SET is_verified=1 WHERE id='floor-1'")
    raise AssertionError('floor was verified without reviewer metadata')
except sqlite3.IntegrityError:
    pass
conn.execute("INSERT INTO place_entrances (id,place_id,name,is_public,is_verified,verified_at,verified_by_email) VALUES ('entrance-private','good','Private entrance',0,1,CURRENT_TIMESTAMP,'reviewer@example.test')")
try:
    conn.execute("INSERT INTO navigation_nodes (id,campus_id,node_type,place_id,entrance_id,latitude,longitude,is_verified,is_public,verified_at,verified_by_email) VALUES ('node-private-entrance','campus_endayesus','entrance','good','entrance-private',13.5,39.5,1,1,CURRENT_TIMESTAMP,'reviewer@example.test')")
    raise AssertionError('public navigation node exposed a private entrance')
except sqlite3.IntegrityError:
    pass

# Category management keeps stable keys while allowing metadata, visibility and order changes.
conn.execute("INSERT INTO campus_categories (id,campus_id,category_key,label,description,icon,color,sort_order,is_active,is_public) VALUES ('category_custom','campus_endayesus','campus-shops','Campus Shops','Campus shops and services','landmark','#32CD32',60,1,1)")
conn.execute("INSERT INTO places (id,campus_id,category_id,slug,name) VALUES ('custom-category-place','campus_endayesus','category_custom','custom-category-place','Campus Shop')")
conn.execute("UPDATE campus_categories SET label='Campus Stores',description='Updated category description',icon='landmark',color='#123456',sort_order=25 WHERE id='category_custom' AND campus_id='campus_endayesus'")
custom = conn.execute("SELECT category_key,label,description,icon,color,sort_order FROM campus_categories WHERE id='category_custom'").fetchone()
assert custom == ('campus-shops','Campus Stores','Updated category description','landmark','#123456',25), custom
assert conn.execute("SELECT COUNT(*) FROM places WHERE category_id='category_custom' AND deleted_at IS NULL").fetchone()[0] == 1
conn.execute("UPDATE campus_categories SET is_public=0 WHERE id='category_custom'")
assert conn.execute("SELECT COUNT(*) FROM places p JOIN campus_categories c ON c.id=p.category_id WHERE p.id='custom-category-place' AND c.is_active=1 AND c.is_public=1").fetchone()[0] == 0
conn.execute("UPDATE campus_categories SET is_public=1,sort_order=15 WHERE id='category_custom'")
assert conn.execute("SELECT is_public,sort_order FROM campus_categories WHERE id='category_custom'").fetchone() == (1,15)
try:
    conn.execute("INSERT INTO campus_categories (id,campus_id,category_key,label) VALUES ('category_duplicate','campus_endayesus','other-key','Buildings')")
    raise AssertionError('duplicate campus category label was accepted by unique constraint')
except sqlite3.IntegrityError:
    pass
# Moderation items are campus-scoped and reviewer assignments must stay in their campus.
conn.execute("INSERT INTO admin_members (id,campus_id,email,role,status) VALUES ('owner_endayesus','campus_endayesus','owner@example.test','owner','active')")
conn.execute("INSERT INTO admin_members (id,campus_id,email,role,status) VALUES ('reviewer_endayesus','campus_endayesus','reviewer@example.test','reviewer','active')")
conn.execute("INSERT INTO admin_members (id,campus_id,email,role,status) VALUES ('editor_other','campus_other','editor@example.test','editor','active')")
conn.execute("INSERT INTO place_suggestions (id,campus_id,place_id,kind,suggested_place_name,field_name,current_value,suggested_value,note) VALUES ('suggestion-correction','campus_endayesus','good','correction',NULL,'description','Old public description','Suggested public description','Please check this correction')")
conn.execute("INSERT INTO place_suggestions (id,campus_id,kind,suggested_place_name,suggested_value,note) VALUES ('suggestion-new-place','campus_endayesus','new_place','Suggested Study Centre','Learning and study space','Near the north campus path')")
conn.execute("INSERT INTO place_reports (id,campus_id,place_id,kind,details) VALUES ('report-wrong-hours','campus_endayesus','good','wrong_hours','The listed hours do not match the posted schedule')")
# A linked new-place draft must stay in the same campus and can be linked only once.
conn.execute("INSERT INTO places (id,campus_id,category_id,slug,name,source_note,created_from_suggestion_id,publication_status,verification_status) VALUES ('suggestion-draft','campus_endayesus','category_building','suggestion-draft','Suggested Study Centre','Awaiting independent verification','suggestion-new-place','draft','needs_review')")
conn.execute("UPDATE place_suggestions SET place_id='suggestion-draft',status='in_review' WHERE id='suggestion-new-place'")
assert conn.execute("SELECT place_id,status FROM place_suggestions WHERE id='suggestion-new-place'").fetchone() == ('suggestion-draft','in_review')
try:
    conn.execute("INSERT INTO places (id,campus_id,category_id,slug,name,source_note,created_from_suggestion_id) VALUES ('suggestion-draft-duplicate','campus_endayesus','category_building','suggestion-draft-duplicate','Duplicate draft','Duplicate','suggestion-new-place')")
    raise AssertionError('more than one place draft was linked to the same suggestion')
except sqlite3.IntegrityError:
    pass
try:
    conn.execute("INSERT INTO places (id,campus_id,category_id,slug,name,source_note,created_from_suggestion_id) VALUES ('suggestion-cross-campus','campus_other','other_building','suggestion-cross-campus','Cross campus draft','Cross campus','suggestion-new-place')")
    raise AssertionError('a place from another campus was linked to this suggestion')
except sqlite3.IntegrityError:
    pass
# Reviewer assignment is constrained to the same campus.
conn.execute("UPDATE place_suggestions SET reviewer_admin_id='reviewer_endayesus',status='in_review' WHERE id='suggestion-correction'")
try:
    conn.execute("UPDATE place_suggestions SET reviewer_admin_id='editor_other' WHERE id='suggestion-correction'")
    raise AssertionError('cross-campus reviewer assignment was accepted')
except sqlite3.IntegrityError:
    pass
# Review status changes and audit records occur together; a failed guarded update creates no audit row.
conn.execute("UPDATE place_suggestions SET status='approved',reviewer_note='Checked against the campus office record',reviewed_at=CURRENT_TIMESTAMP WHERE id='suggestion-correction' AND campus_id='campus_endayesus' AND status IN ('pending','in_review')")
conn.execute("INSERT INTO audit_logs (campus_id,actor_admin_id,actor_email,action,entity_type,entity_id,before_json,after_json) SELECT 'campus_endayesus','reviewer_endayesus','reviewer@example.test','review','place_suggestion','suggestion-correction','{\"status\":\"pending\"}','{\"status\":\"approved\"}' WHERE changes() > 0")
assert conn.execute("SELECT status FROM place_suggestions WHERE id='suggestion-correction'").fetchone()[0] == 'approved'
assert conn.execute("SELECT COUNT(*) FROM audit_logs WHERE entity_type='place_suggestion' AND entity_id='suggestion-correction'").fetchone()[0] == 1
before_audit_count = conn.execute("SELECT COUNT(*) FROM audit_logs WHERE entity_type='place_suggestion'").fetchone()[0]
conn.execute("UPDATE place_suggestions SET status='resolved' WHERE id='suggestion-correction' AND campus_id='campus_endayesus' AND status IN ('pending','in_review')")
conn.execute("INSERT INTO audit_logs (campus_id,actor_admin_id,actor_email,action,entity_type,entity_id,before_json,after_json) SELECT 'campus_endayesus','reviewer_endayesus','reviewer@example.test','review','place_suggestion','suggestion-correction','{}','{}' WHERE changes() > 0")
assert conn.execute("SELECT COUNT(*) FROM audit_logs WHERE entity_type='place_suggestion'").fetchone()[0] == before_audit_count
# A correction approval changes moderation state only; the public place itself is unchanged.
assert conn.execute("SELECT description FROM places WHERE id='good'").fetchone()[0] is None
# Reports are reviewable and may be resolved/rejected, not approved as place changes.
conn.execute("UPDATE place_reports SET status='resolved',reviewer_admin_id='reviewer_endayesus',reviewer_note='Confirmed with campus staff',reviewed_at=CURRENT_TIMESTAMP WHERE id='report-wrong-hours' AND campus_id='campus_endayesus' AND status IN ('pending','in_review')")
assert conn.execute("SELECT status,reviewer_admin_id FROM place_reports WHERE id='report-wrong-hours'").fetchone() == ('resolved','reviewer_endayesus')
# Announcements have explicit audience, publication, scheduling and expiration fields.
announcement_columns = {row[1] for row in conn.execute('PRAGMA table_info(campus_announcements)')}
assert {'audience','published_at'} <= announcement_columns, announcement_columns
conn.execute("INSERT INTO campus_announcements (id,campus_id,title,body,status,publish_at) VALUES ('notice-default','campus_endayesus','Default audience','A campus notice','draft',NULL)")
assert conn.execute("SELECT audience FROM campus_announcements WHERE id='notice-default'").fetchone()[0] == 'all'
try:
    conn.execute("INSERT INTO campus_announcements (id,campus_id,title,body,audience) VALUES ('notice-invalid','campus_endayesus','Bad audience','No','parents')")
    raise AssertionError('invalid announcement audience was accepted')
except sqlite3.IntegrityError:
    pass
now = datetime.datetime.now(datetime.timezone.utc)
iso = lambda value: value.isoformat(timespec='seconds').replace('+00:00','Z')
now_iso = iso(now)
past = iso(now - datetime.timedelta(minutes=10))
future = iso(now + datetime.timedelta(days=1))
expired = iso(now - datetime.timedelta(minutes=1))
conn.execute("INSERT INTO campus_announcements (id,campus_id,title,body,status,publish_at,expires_at,audience,published_at) VALUES ('notice-all','campus_endayesus','All users','General notice','published',?,?, 'all',?)", (past, future, past))
conn.execute("INSERT INTO campus_announcements (id,campus_id,title,body,status,publish_at,expires_at,audience,published_at) VALUES ('notice-students','campus_endayesus','Students','Student notice','published',?,?, 'students',?)", (past, future, past))
conn.execute("INSERT INTO campus_announcements (id,campus_id,title,body,status,publish_at,expires_at,audience,published_at) VALUES ('notice-expired','campus_endayesus','Expired','Expired notice','published',?,?, 'all',?)", (past, expired, past))
conn.execute("INSERT INTO campus_announcements (id,campus_id,title,body,status,publish_at,expires_at,audience) VALUES ('notice-scheduled','campus_endayesus','Scheduled','Future notice','scheduled',?,?, 'visitors')", (future, None))
public_query = "SELECT id FROM campus_announcements WHERE campus_id=? AND status IN ('published','scheduled') AND publish_at IS NOT NULL AND julianday(publish_at)<=julianday(?) AND (expires_at IS NULL OR julianday(expires_at)>julianday(?)) AND audience IN ('all',?) ORDER BY id"
students_visible = {row[0] for row in conn.execute(public_query, (campus[0], now_iso, now_iso, 'students'))}
assert students_visible == {'notice-all','notice-students'}, students_visible
general_visible = {row[0] for row in conn.execute("SELECT id FROM campus_announcements WHERE campus_id=? AND status IN ('published','scheduled') AND publish_at IS NOT NULL AND julianday(publish_at)<=julianday(?) AND (expires_at IS NULL OR julianday(expires_at)>julianday(?)) AND audience='all'", (campus[0], now_iso, now_iso))}
assert general_visible == {'notice-all'}, general_visible
# A scheduled item becomes published when its time arrives; an expired item is archived.
conn.execute("UPDATE campus_announcements SET status='published',published_at=COALESCE(published_at,publish_at),updated_at=? WHERE id='notice-scheduled' AND status='scheduled' AND julianday(publish_at)<=julianday(?)", (now_iso, iso(now + datetime.timedelta(days=2))))
assert conn.execute("SELECT status FROM campus_announcements WHERE id='notice-scheduled'").fetchone()[0] == 'published'
conn.execute("UPDATE campus_announcements SET status='archived',updated_at=? WHERE id='notice-expired' AND status='published' AND julianday(expires_at)<=julianday(?)", (now_iso, now_iso))
assert conn.execute("SELECT status FROM campus_announcements WHERE id='notice-expired'").fetchone()[0] == 'archived'
print('Administrator identity uniqueness, pending invitation and last-owner invariants passed.')
print('Announcement audience, schedule, expiration and public-visibility invariants passed.')
print('Moderation tenant, draft-link, status-transition, and audit invariants passed.')
assert not list(conn.execute('PRAGMA foreign_key_check'))
print('D1 SQL executed successfully in SQLite; all schema constraints passed.')
print('Admin place aggregate query returned correct photo, entrance and opening-hours counts.')
print('Photo review, privacy, cover uniqueness and soft-delete constraints passed.')
print('Category metadata, counts, visibility, stable-key and ordering checks passed.')
`;
const schemaCheck = spawnSync('python3', ['-c', python, 'migrations/0001_initial_schema.sql', 'migrations/0002_seed_endayesus_categories.sql', 'migrations/0003_multilingual_names_and_navigation.sql', 'migrations/0004_photo_management.sql', 'migrations/0005_suggestion_draft_link.sql', 'migrations/0006_announcement_targeting.sql', 'migrations/0007_admin_identity_and_management.sql', adminPlaceSelect], { encoding: 'utf8' });
check('D1 migrations execute and integrity/publication constraints pass in SQLite', schemaCheck.status === 0);
check('Admin place aggregate query executes against D1 schema and returns accurate counts', schemaCheck.status === 0 && schemaCheck.stdout.includes('Admin place aggregate query returned correct photo, entrance and opening-hours counts.'));
check('Photo lifecycle and integrity rules execute against the migrated D1 schema', schemaCheck.status === 0 && schemaCheck.stdout.includes('Photo review, privacy, cover uniqueness and soft-delete constraints passed.'));
check('Category metadata, visibility, stable keys, and counts execute correctly against D1 schema', schemaCheck.status === 0 && schemaCheck.stdout.includes('Category metadata, counts, visibility, stable-key and ordering checks passed.'));
check('Moderation tenant, draft-link, status-transition and audit invariants execute against D1 schema', schemaCheck.status === 0 && schemaCheck.stdout.includes('Moderation tenant, draft-link, status-transition, and audit invariants passed.'));
check('Announcement audience, schedule, expiration and public-visibility constraints execute in D1', schemaCheck.status === 0 && schemaCheck.stdout.includes('Announcement audience, schedule, expiration and public-visibility invariants passed.'));
check('Administrator subject, pending invitation and last-owner safeguards execute in D1', schemaCheck.status === 0 && schemaCheck.stdout.includes('Administrator identity uniqueness, pending invitation and last-owner invariants passed.'));
if (schemaCheck.stdout.trim()) console.log(schemaCheck.stdout.trim());
if (schemaCheck.stderr.trim()) console.error(schemaCheck.stderr.trim());

const workerBundle = await build({ entryPoints: ['worker/index.ts'], bundle: true, platform: 'browser', target: 'es2022', write: false, logLevel: 'silent' }).then(() => true).catch((error) => { console.error(error); return false; });
check('Worker bundle compiles with esbuild for the Workers runtime', workerBundle);

console.log(`\n${passed} passed, ${failed} failed.`);
if (failed) process.exit(1);
