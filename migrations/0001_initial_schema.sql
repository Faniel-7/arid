-- ARID / Endayesus Campus Information System
-- Cloudflare D1 (SQLite) schema. No real campus places are seeded here.


CREATE TABLE IF NOT EXISTS campuses (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  city TEXT,
  region TEXT,
  country TEXT NOT NULL DEFAULT 'Ethiopia',
  country_code TEXT NOT NULL DEFAULT 'ET' CHECK (length(country_code) = 2),
  timezone TEXT NOT NULL DEFAULT 'Africa/Addis_Ababa',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS campus_categories (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  category_key TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT,
  icon TEXT NOT NULL DEFAULT 'map-pin',
  color TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  is_public INTEGER NOT NULL DEFAULT 1 CHECK (is_public IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (campus_id, category_key),
  UNIQUE (campus_id, label),
  UNIQUE (id, campus_id)
);

-- Application identities are provider-neutral. Admin identity is currently
-- verified by Cloudflare Access; public account sign-in can be connected later.
CREATE TABLE IF NOT EXISTS user_profiles (
  id TEXT PRIMARY KEY,
  auth_provider TEXT NOT NULL CHECK (auth_provider IN ('cloudflare_access', 'oidc', 'email')),
  auth_subject TEXT NOT NULL,
  email TEXT,
  display_name TEXT,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (auth_provider, auth_subject)
);

CREATE TABLE IF NOT EXISTS admin_members (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  email TEXT NOT NULL COLLATE NOCASE,
  display_name TEXT,
  role TEXT NOT NULL CHECK (role IN ('owner', 'editor', 'reviewer')),
  status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'active', 'suspended')),
  invited_by_email TEXT,
  invited_at TEXT,
  accepted_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (campus_id, email),
  UNIQUE (id, campus_id)
);

CREATE TABLE IF NOT EXISTS admin_invitations (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  email TEXT NOT NULL COLLATE NOCASE,
  role TEXT NOT NULL CHECK (role IN ('editor', 'reviewer')),
  token_hash TEXT NOT NULL UNIQUE,
  invited_by_admin_id TEXT NOT NULL REFERENCES admin_members(id),
  expires_at TEXT NOT NULL,
  accepted_at TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES campus_categories(id) ON DELETE RESTRICT,
  parent_place_id TEXT REFERENCES places(id) ON DELETE SET NULL,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  subtitle TEXT,
  short_description TEXT,
  description TEXT,
  building_code TEXT,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'published', 'hidden')),
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'needs_review', 'verified')),
  verification_note TEXT,
  data_source TEXT,
  source_note TEXT,
  coordinate_kind TEXT NOT NULL DEFAULT 'place_pin' CHECK (coordinate_kind IN ('place_pin', 'building_center', 'main_entrance', 'other')),
  coordinate_source TEXT,
  coordinate_accuracy_m REAL CHECK (coordinate_accuracy_m IS NULL OR coordinate_accuracy_m >= 0),
  latitude REAL CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90)),
  longitude REAL CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180)),
  floor_count INTEGER CHECK (floor_count IS NULL OR floor_count >= 0),
  contact_email TEXT,
  contact_phone TEXT,
  website_url TEXT,
  verified_at TEXT,
  verified_by_email TEXT,
  created_by_email TEXT,
  updated_by_email TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT,
  CHECK ((latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL)),
  UNIQUE (campus_id, slug),
  UNIQUE (id, campus_id)
);

CREATE TABLE IF NOT EXISTS campus_boundaries (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  geometry_type TEXT NOT NULL DEFAULT 'Polygon' CHECK (geometry_type IN ('Polygon', 'MultiPolygon')),
  geojson TEXT NOT NULL CHECK (json_valid(geojson) AND json_extract(geojson, '$.type') = geometry_type),
  is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
  coordinate_source TEXT,
  source_note TEXT,
  verified_at TEXT,
  verified_by_email TEXT,
  created_by_email TEXT,
  updated_by_email TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (campus_id, label)
);

CREATE TABLE IF NOT EXISTS place_geometries (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  geometry_type TEXT NOT NULL CHECK (geometry_type IN ('Polygon', 'MultiPolygon')),
  geojson TEXT NOT NULL CHECK (json_valid(geojson) AND json_extract(geojson, '$.type') = geometry_type),
  is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
  source_note TEXT,
  verified_at TEXT,
  verified_by_email TEXT,
  created_by_email TEXT,
  updated_by_email TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS place_floors (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  floor_code TEXT NOT NULL,
  floor_name TEXT NOT NULL,
  floor_number INTEGER,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
  source_note TEXT,
  verified_at TEXT,
  verified_by_email TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (place_id, floor_code),
  UNIQUE (id, place_id)
);

CREATE TABLE IF NOT EXISTS place_entrances (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  floor_id TEXT REFERENCES place_floors(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  latitude REAL CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90)),
  longitude REAL CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180)),
  coordinate_source TEXT,
  coordinate_accuracy_m REAL CHECK (coordinate_accuracy_m IS NULL OR coordinate_accuracy_m >= 0),
  is_main INTEGER NOT NULL DEFAULT 0 CHECK (is_main IN (0, 1)),
  is_public INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0, 1)),
  is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
  step_free_access INTEGER CHECK (step_free_access IS NULL OR step_free_access IN (0, 1)),
  access_notes TEXT,
  source_note TEXT,
  verified_at TEXT,
  verified_by_email TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL))
);

-- weekday: Sunday=0 through Saturday=6 (matches JavaScript Date.getDay()).
-- Multiple rows for a weekday support a midday closure.
CREATE TABLE IF NOT EXISTS place_opening_hours (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  opens_at TEXT,
  closes_at TEXT,
  is_closed INTEGER NOT NULL DEFAULT 0 CHECK (is_closed IN (0, 1)),
  note TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
  source_note TEXT,
  verified_at TEXT,
  verified_by_email TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (is_closed = 1 OR (opens_at IS NOT NULL AND closes_at IS NOT NULL)),
  CHECK (opens_at IS NULL OR (opens_at GLOB '[0-2][0-9]:[0-5][0-9]' AND opens_at BETWEEN '00:00' AND '23:59')),
  CHECK (closes_at IS NULL OR (closes_at GLOB '[0-2][0-9]:[0-5][0-9]' AND closes_at BETWEEN '00:00' AND '23:59'))
);

CREATE TABLE IF NOT EXISTS place_opening_exceptions (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  exception_date TEXT NOT NULL,
  label TEXT,
  is_closed INTEGER NOT NULL DEFAULT 0 CHECK (is_closed IN (0, 1)),
  note TEXT,
  is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
  source_note TEXT,
  verified_at TEXT,
  verified_by_email TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (place_id, exception_date)
);

CREATE TABLE IF NOT EXISTS place_opening_exception_periods (
  id TEXT PRIMARY KEY,
  exception_id TEXT NOT NULL REFERENCES place_opening_exceptions(id) ON DELETE CASCADE,
  opens_at TEXT NOT NULL,
  closes_at TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  CHECK (opens_at GLOB '[0-2][0-9]:[0-5][0-9]' AND opens_at BETWEEN '00:00' AND '23:59'),
  CHECK (closes_at GLOB '[0-2][0-9]:[0-5][0-9]' AND closes_at BETWEEN '00:00' AND '23:59')
);

CREATE TABLE IF NOT EXISTS place_photos (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL UNIQUE,
  original_filename TEXT,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/avif')),
  file_size INTEGER NOT NULL CHECK (file_size > 0 AND file_size <= 8388608),
  caption TEXT,
  alt_text TEXT,
  is_cover INTEGER NOT NULL DEFAULT 0 CHECK (is_cover IN (0, 1)),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('public', 'private')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  uploaded_by_email TEXT,
  permission_status TEXT NOT NULL DEFAULT 'unknown' CHECK (permission_status IN ('unknown', 'confirmed', 'restricted')),
  permission_note TEXT,
  source_note TEXT,
  photographed_at TEXT,
  reviewed_by_email TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (visibility <> 'public' OR (alt_text IS NOT NULL AND length(trim(alt_text)) > 0))
);

CREATE TABLE IF NOT EXISTS saved_places (
  profile_id TEXT NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  place_id TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (profile_id, place_id)
);

CREATE TABLE IF NOT EXISTS place_suggestions (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  submitted_by_profile_id TEXT REFERENCES user_profiles(id) ON DELETE SET NULL,
  place_id TEXT REFERENCES places(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('correction', 'new_place', 'entrance_info', 'other')),
  suggested_place_name TEXT,
  field_name TEXT,
  current_value TEXT,
  suggested_value TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_review', 'approved', 'rejected', 'resolved')),
  reviewer_admin_id TEXT REFERENCES admin_members(id) ON DELETE SET NULL,
  reviewer_note TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS place_reports (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  submitted_by_profile_id TEXT REFERENCES user_profiles(id) ON DELETE SET NULL,
  place_id TEXT REFERENCES places(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('wrong_location', 'wrong_hours', 'missing_place', 'incorrect_details', 'accessibility', 'other')),
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_review', 'approved', 'rejected', 'resolved')),
  reviewer_admin_id TEXT REFERENCES admin_members(id) ON DELETE SET NULL,
  reviewer_note TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS campus_announcements (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published', 'archived')),
  publish_at TEXT,
  expires_at TEXT,
  created_by_email TEXT,
  published_by_email TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS campus_settings (
  campus_id TEXT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  setting_key TEXT NOT NULL,
  setting_value TEXT NOT NULL CHECK (json_valid(setting_value)),
  updated_by_email TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (campus_id, setting_key)
);

-- IP addresses are never stored in this table. The Worker stores an HMAC digest.
CREATE TABLE IF NOT EXISTS submission_rate_limits (
  subject_hash TEXT NOT NULL,
  endpoint_key TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (subject_hash, endpoint_key, window_start)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campus_id TEXT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  actor_admin_id TEXT REFERENCES admin_members(id) ON DELETE SET NULL,
  actor_email TEXT,
  action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete', 'verify', 'publish', 'hide', 'review', 'invite_admin', 'upload_photo', 'delete_photo', 'settings')),
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  before_json TEXT CHECK (before_json IS NULL OR json_valid(before_json)),
  after_json TEXT CHECK (after_json IS NULL OR json_valid(after_json)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Tenant consistency guards. These protect against cross-campus references even
-- if a future maintenance script writes directly to D1 instead of using the API.
CREATE TRIGGER IF NOT EXISTS places_tenant_guard_insert
BEFORE INSERT ON places
WHEN NOT EXISTS (
  SELECT 1 FROM campus_categories c
  WHERE c.id = NEW.category_id AND c.campus_id = NEW.campus_id
) OR (
  NEW.parent_place_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM places p WHERE p.id = NEW.parent_place_id AND p.campus_id = NEW.campus_id
  )
)
BEGIN
  SELECT RAISE(ABORT, 'Place category and parent must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS places_tenant_guard_update
BEFORE UPDATE OF campus_id, category_id, parent_place_id ON places
WHEN NOT EXISTS (
  SELECT 1 FROM campus_categories c
  WHERE c.id = NEW.category_id AND c.campus_id = NEW.campus_id
) OR (
  NEW.parent_place_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM places p WHERE p.id = NEW.parent_place_id AND p.campus_id = NEW.campus_id
  )
)
BEGIN
  SELECT RAISE(ABORT, 'Place category and parent must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS entrance_floor_guard_insert
BEFORE INSERT ON place_entrances
WHEN NEW.floor_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM place_floors f WHERE f.id = NEW.floor_id AND f.place_id = NEW.place_id
)
BEGIN
  SELECT RAISE(ABORT, 'Entrance floor must belong to the same place');
END;

CREATE TRIGGER IF NOT EXISTS entrance_floor_guard_update
BEFORE UPDATE OF floor_id, place_id ON place_entrances
WHEN NEW.floor_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM place_floors f WHERE f.id = NEW.floor_id AND f.place_id = NEW.place_id
)
BEGIN
  SELECT RAISE(ABORT, 'Entrance floor must belong to the same place');
END;

CREATE TRIGGER IF NOT EXISTS suggestion_place_guard_insert
BEFORE INSERT ON place_suggestions
WHEN NEW.place_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM places p WHERE p.id = NEW.place_id AND p.campus_id = NEW.campus_id
)
BEGIN
  SELECT RAISE(ABORT, 'Suggested place must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS suggestion_place_guard_update
BEFORE UPDATE OF place_id, campus_id ON place_suggestions
WHEN NEW.place_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM places p WHERE p.id = NEW.place_id AND p.campus_id = NEW.campus_id
)
BEGIN
  SELECT RAISE(ABORT, 'Suggested place must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS report_place_guard_insert
BEFORE INSERT ON place_reports
WHEN NEW.place_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM places p WHERE p.id = NEW.place_id AND p.campus_id = NEW.campus_id
)
BEGIN
  SELECT RAISE(ABORT, 'Reported place must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS report_place_guard_update
BEFORE UPDATE OF place_id, campus_id ON place_reports
WHEN NEW.place_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM places p WHERE p.id = NEW.place_id AND p.campus_id = NEW.campus_id
)
BEGIN
  SELECT RAISE(ABORT, 'Reported place must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS suggestion_reviewer_guard_insert
BEFORE INSERT ON place_suggestions
WHEN NEW.reviewer_admin_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM admin_members a WHERE a.id = NEW.reviewer_admin_id AND a.campus_id = NEW.campus_id
)
BEGIN
  SELECT RAISE(ABORT, 'Suggestion reviewer must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS suggestion_reviewer_guard_update
BEFORE UPDATE OF reviewer_admin_id, campus_id ON place_suggestions
WHEN NEW.reviewer_admin_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM admin_members a WHERE a.id = NEW.reviewer_admin_id AND a.campus_id = NEW.campus_id
)
BEGIN
  SELECT RAISE(ABORT, 'Suggestion reviewer must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS report_reviewer_guard_insert
BEFORE INSERT ON place_reports
WHEN NEW.reviewer_admin_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM admin_members a WHERE a.id = NEW.reviewer_admin_id AND a.campus_id = NEW.campus_id
)
BEGIN
  SELECT RAISE(ABORT, 'Report reviewer must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS report_reviewer_guard_update
BEFORE UPDATE OF reviewer_admin_id, campus_id ON place_reports
WHEN NEW.reviewer_admin_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM admin_members a WHERE a.id = NEW.reviewer_admin_id AND a.campus_id = NEW.campus_id
)
BEGIN
  SELECT RAISE(ABORT, 'Report reviewer must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS invitation_admin_guard_insert
BEFORE INSERT ON admin_invitations
WHEN NOT EXISTS (
  SELECT 1 FROM admin_members a WHERE a.id = NEW.invited_by_admin_id AND a.campus_id = NEW.campus_id
)
BEGIN
  SELECT RAISE(ABORT, 'Inviting administrator must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS audit_admin_guard_insert
BEFORE INSERT ON audit_logs
WHEN NEW.actor_admin_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM admin_members a WHERE a.id = NEW.actor_admin_id AND a.campus_id = NEW.campus_id
)
BEGIN
  SELECT RAISE(ABORT, 'Audit actor must belong to the same campus');
END;

CREATE INDEX IF NOT EXISTS idx_categories_public ON campus_categories(campus_id, is_active, is_public, sort_order);
CREATE INDEX IF NOT EXISTS idx_places_public_listing ON places(campus_id, publication_status, verification_status, category_id, name) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_places_parent ON places(parent_place_id);
CREATE INDEX IF NOT EXISTS idx_place_geometries_place ON place_geometries(place_id, is_verified);
CREATE INDEX IF NOT EXISTS idx_floors_place_order ON place_floors(place_id, is_verified, sort_order);
CREATE INDEX IF NOT EXISTS idx_entrances_place_order ON place_entrances(place_id, is_verified, is_public, sort_order);
CREATE INDEX IF NOT EXISTS idx_hours_place_weekday ON place_opening_hours(place_id, is_verified, weekday, sort_order);
CREATE INDEX IF NOT EXISTS idx_exceptions_place_date ON place_opening_exceptions(place_id, is_verified, exception_date);
CREATE INDEX IF NOT EXISTS idx_photos_place_visibility ON place_photos(place_id, visibility, reviewed_at, sort_order);
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_cover_photo_per_place ON place_photos(place_id) WHERE is_cover = 1;
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_main_entrance_per_place ON place_entrances(place_id) WHERE is_main = 1;
CREATE INDEX IF NOT EXISTS idx_saved_places_profile ON saved_places(profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_suggestions_queue ON place_suggestions(campus_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_queue ON place_reports(campus_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_public ON campus_announcements(campus_id, status, publish_at, expires_at);
CREATE INDEX IF NOT EXISTS idx_admin_members_email ON admin_members(campus_id, email, status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_campus_date ON audit_logs(campus_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_submission_rate_limits_window ON submission_rate_limits(window_start);

-- Published locations must be verified and mapped. The API also checks this
-- before publishing; triggers protect against mistakes made via direct SQL.
CREATE TRIGGER IF NOT EXISTS places_publish_guard_insert
BEFORE INSERT ON places
WHEN NEW.publication_status = 'published'
 AND (NEW.verification_status <> 'verified' OR NEW.latitude IS NULL OR NEW.longitude IS NULL
      OR NEW.coordinate_source IS NULL OR length(trim(NEW.coordinate_source)) = 0
      OR NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL
      OR NOT EXISTS (SELECT 1 FROM campus_categories c WHERE c.id = NEW.category_id AND c.campus_id = NEW.campus_id AND c.is_active = 1 AND c.is_public = 1))
BEGIN
  SELECT RAISE(ABORT, 'A place must be verified and mapped before publication');
END;

CREATE TRIGGER IF NOT EXISTS places_publish_guard_update
BEFORE UPDATE OF publication_status, verification_status, latitude, longitude, coordinate_source, verified_at, verified_by_email, category_id ON places
WHEN NEW.publication_status = 'published'
 AND (NEW.verification_status <> 'verified' OR NEW.latitude IS NULL OR NEW.longitude IS NULL
      OR NEW.coordinate_source IS NULL OR length(trim(NEW.coordinate_source)) = 0
      OR NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL
      OR NOT EXISTS (SELECT 1 FROM campus_categories c WHERE c.id = NEW.category_id AND c.campus_id = NEW.campus_id AND c.is_active = 1 AND c.is_public = 1))
BEGIN
  SELECT RAISE(ABORT, 'A place must be verified and mapped before publication');
END;


-- Verification is attached to each fact, not merely inherited from the parent place.
CREATE TRIGGER IF NOT EXISTS place_geometry_verify_guard_insert
BEFORE INSERT ON place_geometries
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified place geometry requires reviewer and timestamp'); END;
CREATE TRIGGER IF NOT EXISTS place_geometry_verify_guard_update
BEFORE UPDATE OF is_verified, verified_at, verified_by_email ON place_geometries
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified place geometry requires reviewer and timestamp'); END;

CREATE TRIGGER IF NOT EXISTS place_floor_verify_guard_insert
BEFORE INSERT ON place_floors
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified floor requires reviewer and timestamp'); END;
CREATE TRIGGER IF NOT EXISTS place_floor_verify_guard_update
BEFORE UPDATE OF is_verified, verified_at, verified_by_email ON place_floors
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified floor requires reviewer and timestamp'); END;

CREATE TRIGGER IF NOT EXISTS place_entrance_verify_guard_insert
BEFORE INSERT ON place_entrances
WHEN (NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL))
  OR (NEW.is_public = 1 AND NEW.is_verified <> 1)
BEGIN SELECT RAISE(ABORT, 'A public entrance must be verified and include reviewer metadata'); END;
CREATE TRIGGER IF NOT EXISTS place_entrance_verify_guard_update
BEFORE UPDATE OF is_verified, is_public, verified_at, verified_by_email ON place_entrances
WHEN (NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL))
  OR (NEW.is_public = 1 AND NEW.is_verified <> 1)
BEGIN SELECT RAISE(ABORT, 'A public entrance must be verified and include reviewer metadata'); END;

CREATE TRIGGER IF NOT EXISTS opening_hours_verify_guard_insert
BEFORE INSERT ON place_opening_hours
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified opening hours require reviewer and timestamp'); END;
CREATE TRIGGER IF NOT EXISTS opening_hours_verify_guard_update
BEFORE UPDATE OF is_verified, verified_at, verified_by_email ON place_opening_hours
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified opening hours require reviewer and timestamp'); END;

CREATE TRIGGER IF NOT EXISTS opening_exception_verify_guard_insert
BEFORE INSERT ON place_opening_exceptions
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified opening exception requires reviewer and timestamp'); END;
CREATE TRIGGER IF NOT EXISTS opening_exception_verify_guard_update
BEFORE UPDATE OF is_verified, verified_at, verified_by_email ON place_opening_exceptions
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified opening exception requires reviewer and timestamp'); END;

CREATE TRIGGER IF NOT EXISTS campus_boundary_verify_guard_insert
BEFORE INSERT ON campus_boundaries
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified campus boundary requires reviewer and timestamp'); END;
CREATE TRIGGER IF NOT EXISTS campus_boundary_verify_guard_update
BEFORE UPDATE OF is_verified, verified_at, verified_by_email ON campus_boundaries
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified campus boundary requires reviewer and timestamp'); END;

-- A photo stays private until an administrator explicitly reviews it. A photo
-- cannot become public unless its parent place/category are already public.
CREATE TRIGGER IF NOT EXISTS place_photo_public_guard_insert
BEFORE INSERT ON place_photos
WHEN NEW.visibility = 'public' AND (
  NEW.reviewed_at IS NULL OR NEW.reviewed_by_email IS NULL OR NEW.permission_status <> 'confirmed'
  OR NOT EXISTS (
    SELECT 1 FROM places p JOIN campus_categories c ON c.id = p.category_id
    WHERE p.id = NEW.place_id AND p.publication_status = 'published'
      AND p.verification_status = 'verified' AND p.deleted_at IS NULL
      AND c.is_active = 1 AND c.is_public = 1
  )
)
BEGIN SELECT RAISE(ABORT, 'A public photo requires review and a published verified place'); END;
CREATE TRIGGER IF NOT EXISTS place_photo_public_guard_update
BEFORE UPDATE OF visibility, reviewed_at, reviewed_by_email, permission_status, place_id ON place_photos
WHEN NEW.visibility = 'public' AND (
  NEW.reviewed_at IS NULL OR NEW.reviewed_by_email IS NULL OR NEW.permission_status <> 'confirmed'
  OR NOT EXISTS (
    SELECT 1 FROM places p JOIN campus_categories c ON c.id = p.category_id
    WHERE p.id = NEW.place_id AND p.publication_status = 'published'
      AND p.verification_status = 'verified' AND p.deleted_at IS NULL
      AND c.is_active = 1 AND c.is_public = 1
  )
)
BEGIN SELECT RAISE(ABORT, 'A public photo requires review and a published verified place'); END;
