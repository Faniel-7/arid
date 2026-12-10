-- Link an accepted public new-place suggestion to the draft it created.
-- A suggestion may create at most one draft, including under concurrent requests.
ALTER TABLE places
  ADD COLUMN created_from_suggestion_id TEXT REFERENCES place_suggestions(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_places_one_draft_per_suggestion
  ON places(created_from_suggestion_id)
  WHERE created_from_suggestion_id IS NOT NULL;

CREATE TRIGGER IF NOT EXISTS places_suggestion_tenant_guard_insert
BEFORE INSERT ON places
WHEN NEW.created_from_suggestion_id IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM place_suggestions s
    WHERE s.id = NEW.created_from_suggestion_id AND s.campus_id = NEW.campus_id
  ) THEN RAISE(ABORT, 'place suggestion belongs to a different campus') END;
END;

CREATE TRIGGER IF NOT EXISTS places_suggestion_tenant_guard_update
BEFORE UPDATE OF created_from_suggestion_id, campus_id ON places
WHEN NEW.created_from_suggestion_id IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM place_suggestions s
    WHERE s.id = NEW.created_from_suggestion_id AND s.campus_id = NEW.campus_id
  ) THEN RAISE(ABORT, 'place suggestion belongs to a different campus') END;
END;
