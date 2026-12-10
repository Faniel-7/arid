-- Administrator identity binding and managed membership metadata.
-- Invitation tokens remain one-time secrets; only SHA-256 hashes are stored.
ALTER TABLE admin_members ADD COLUMN auth_subject TEXT;
ALTER TABLE admin_members ADD COLUMN last_seen_at TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_members_campus_auth_subject
  ON admin_members(campus_id, auth_subject)
  WHERE auth_subject IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_admin_members_campus_role_status
  ON admin_members(campus_id, role, status);

CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_invitations_one_pending_per_email
  ON admin_invitations(campus_id, email)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_admin_invitations_expiration
  ON admin_invitations(campus_id, expires_at);

-- Defense in depth: an owner cannot accidentally remove the final active owner.
CREATE TRIGGER IF NOT EXISTS admin_members_prevent_last_owner_update
BEFORE UPDATE OF role, status ON admin_members
WHEN OLD.role = 'owner' AND OLD.status = 'active'
  AND (NEW.role <> 'owner' OR NEW.status <> 'active')
  AND (SELECT COUNT(*) FROM admin_members WHERE campus_id = OLD.campus_id AND role = 'owner' AND status = 'active') <= 1
BEGIN
  SELECT RAISE(ABORT, 'cannot_remove_last_active_owner');
END;
