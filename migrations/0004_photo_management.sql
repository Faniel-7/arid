-- Photo review lifecycle and safe deletion metadata.
-- Uploaded objects remain private until a reviewer explicitly approves them.
ALTER TABLE place_photos ADD COLUMN review_status TEXT NOT NULL DEFAULT 'pending'
  CHECK (review_status IN ('pending', 'approved', 'kept_private', 'rejected'));
ALTER TABLE place_photos ADD COLUMN deleted_at TEXT;
ALTER TABLE place_photos ADD COLUMN storage_cleanup_pending INTEGER NOT NULL DEFAULT 0
  CHECK (storage_cleanup_pending IN (0, 1));
ALTER TABLE place_photos ADD COLUMN updated_at TEXT;
UPDATE place_photos SET updated_at = created_at WHERE updated_at IS NULL;

-- Existing public flags predate the per-photo review lifecycle. Fail closed and
-- require explicit re-review rather than assuming old metadata is sufficient.
UPDATE place_photos SET visibility = 'private', review_status = 'pending',
  reviewed_by_email = NULL, reviewed_at = NULL, updated_at = CURRENT_TIMESTAMP;
UPDATE place_photos SET is_cover = 0 WHERE deleted_at IS NOT NULL;
UPDATE place_photos SET is_cover = 0
WHERE is_cover = 1 AND EXISTS (
  SELECT 1 FROM place_photos AS earlier
  WHERE earlier.place_id = place_photos.place_id AND earlier.deleted_at IS NULL
    AND earlier.is_cover = 1
    AND (earlier.created_at < place_photos.created_at
      OR (earlier.created_at = place_photos.created_at AND earlier.id < place_photos.id))
);

CREATE INDEX IF NOT EXISTS idx_place_photos_active_place_order
  ON place_photos(place_id, deleted_at, sort_order, created_at);
CREATE INDEX IF NOT EXISTS idx_place_photos_pending_review
  ON place_photos(review_status, created_at) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_place_photos_one_active_cover_per_place
  ON place_photos(place_id) WHERE is_cover = 1 AND deleted_at IS NULL;

-- Recreate the publication guards with stricter requirements. A public image
-- needs explicit review, documented source and permission, meaningful alt text,
-- a non-deleted photo, and a published + verified public parent place/category.
DROP TRIGGER IF EXISTS place_photo_public_guard_insert;
DROP TRIGGER IF EXISTS place_photo_public_guard_update;

CREATE TRIGGER place_photo_public_guard_insert
BEFORE INSERT ON place_photos
WHEN NEW.visibility = 'public' AND (
  NEW.deleted_at IS NOT NULL OR NEW.review_status <> 'approved'
  OR NEW.reviewed_at IS NULL OR NEW.reviewed_by_email IS NULL
  OR NEW.permission_status <> 'confirmed'
  OR NEW.permission_note IS NULL OR length(trim(NEW.permission_note)) = 0
  OR NEW.source_note IS NULL OR length(trim(NEW.source_note)) = 0
  OR NEW.alt_text IS NULL OR length(trim(NEW.alt_text)) = 0
  OR NOT EXISTS (
    SELECT 1 FROM places p JOIN campus_categories c ON c.id = p.category_id
    WHERE p.id = NEW.place_id AND p.publication_status = 'published'
      AND p.verification_status = 'verified' AND p.deleted_at IS NULL
      AND c.is_active = 1 AND c.is_public = 1
  )
)
BEGIN SELECT RAISE(ABORT, 'A public photo requires complete rights, source, alt-text and review evidence on a published verified place'); END;

CREATE TRIGGER place_photo_public_guard_update
BEFORE UPDATE OF visibility, review_status, reviewed_at, reviewed_by_email,
  permission_status, permission_note, source_note, alt_text, deleted_at, place_id ON place_photos
WHEN NEW.visibility = 'public' AND (
  NEW.deleted_at IS NOT NULL OR NEW.review_status <> 'approved'
  OR NEW.reviewed_at IS NULL OR NEW.reviewed_by_email IS NULL
  OR NEW.permission_status <> 'confirmed'
  OR NEW.permission_note IS NULL OR length(trim(NEW.permission_note)) = 0
  OR NEW.source_note IS NULL OR length(trim(NEW.source_note)) = 0
  OR NEW.alt_text IS NULL OR length(trim(NEW.alt_text)) = 0
  OR NOT EXISTS (
    SELECT 1 FROM places p JOIN campus_categories c ON c.id = p.category_id
    WHERE p.id = NEW.place_id AND p.publication_status = 'published'
      AND p.verification_status = 'verified' AND p.deleted_at IS NULL
      AND c.is_active = 1 AND c.is_public = 1
  )
)
BEGIN SELECT RAISE(ABORT, 'A public photo requires complete rights, source, alt-text and review evidence on a published verified place'); END;
