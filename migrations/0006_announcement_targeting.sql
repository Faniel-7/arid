-- Announcement audience targeting and actual publication timestamp.
-- Existing announcements become campus-wide by default, preserving their intent.
ALTER TABLE campus_announcements
  ADD COLUMN audience TEXT NOT NULL DEFAULT 'all'
  CHECK (audience IN ('all', 'students', 'staff', 'visitors'));

ALTER TABLE campus_announcements
  ADD COLUMN published_at TEXT;

CREATE INDEX IF NOT EXISTS idx_announcements_audience_schedule
  ON campus_announcements(campus_id, audience, status, publish_at, expires_at);
