-- Searchable alternate names and verified campus walking-network data.
-- This migration creates empty structures only; no routes or coordinates are invented.

CREATE TABLE IF NOT EXISTS place_aliases (
  id TEXT PRIMARY KEY,
  place_id TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  alias TEXT NOT NULL CHECK (length(trim(alias)) BETWEEN 1 AND 160),
  language_code TEXT NOT NULL CHECK (length(language_code) BETWEEN 2 AND 16),
  alias_type TEXT NOT NULL DEFAULT 'alternate_name' CHECK (alias_type IN ('alternate_name', 'local_name', 'abbreviation', 'former_name', 'search_keyword')),
  is_searchable INTEGER NOT NULL DEFAULT 1 CHECK (is_searchable IN (0, 1)),
  is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
  source_note TEXT,
  verified_at TEXT,
  verified_by_email TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (place_id, language_code, alias)
);

CREATE TABLE IF NOT EXISTS navigation_nodes (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  node_type TEXT NOT NULL CHECK (node_type IN ('entrance', 'intersection', 'junction', 'stairs', 'ramp', 'elevator', 'destination', 'other')),
  label TEXT,
  place_id TEXT REFERENCES places(id) ON DELETE CASCADE,
  entrance_id TEXT REFERENCES place_entrances(id) ON DELETE SET NULL,
  floor_id TEXT REFERENCES place_floors(id) ON DELETE SET NULL,
  latitude REAL CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90)),
  longitude REAL CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180)),
  is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
  is_public INTEGER NOT NULL DEFAULT 1 CHECK (is_public IN (0, 1)),
  coordinate_source TEXT,
  coordinate_accuracy_m REAL CHECK (coordinate_accuracy_m IS NULL OR coordinate_accuracy_m >= 0),
  source_note TEXT,
  verified_at TEXT,
  verified_by_email TEXT,
  created_by_email TEXT,
  updated_by_email TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL)),
  UNIQUE (id, campus_id)
);

CREATE TABLE IF NOT EXISTS navigation_paths (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  from_node_id TEXT NOT NULL REFERENCES navigation_nodes(id) ON DELETE CASCADE,
  to_node_id TEXT NOT NULL REFERENCES navigation_nodes(id) ON DELETE CASCADE,
  name TEXT,
  path_type TEXT NOT NULL CHECK (path_type IN ('walkway', 'road_crossing', 'stairs', 'ramp', 'corridor', 'elevator', 'other')),
  geometry_json TEXT NOT NULL CHECK (json_valid(geometry_json) AND json_extract(geometry_json, '$.type') = 'LineString'),
  distance_meters REAL CHECK (distance_meters IS NULL OR distance_meters > 0),
  surface TEXT,
  width_meters REAL CHECK (width_meters IS NULL OR width_meters >= 0),
  incline_percent REAL,
  step_free_access INTEGER CHECK (step_free_access IS NULL OR step_free_access IN (0, 1)),
  is_bidirectional INTEGER NOT NULL DEFAULT 1 CHECK (is_bidirectional IN (0, 1)),
  is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
  is_public INTEGER NOT NULL DEFAULT 1 CHECK (is_public IN (0, 1)),
  access_notes TEXT,
  source_note TEXT,
  verified_at TEXT,
  verified_by_email TEXT,
  created_by_email TEXT,
  updated_by_email TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (from_node_id <> to_node_id),
  CHECK (path_type <> 'stairs' OR step_free_access IS NULL OR step_free_access = 0)
);

CREATE INDEX IF NOT EXISTS idx_place_aliases_search ON place_aliases(place_id, is_searchable, language_code);
CREATE INDEX IF NOT EXISTS idx_navigation_nodes_campus ON navigation_nodes(campus_id, is_verified, is_public);
CREATE INDEX IF NOT EXISTS idx_navigation_paths_graph ON navigation_paths(campus_id, is_verified, is_public, from_node_id, to_node_id);

CREATE TRIGGER IF NOT EXISTS navigation_node_tenant_guard_insert
BEFORE INSERT ON navigation_nodes
WHEN (NEW.place_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM places p WHERE p.id = NEW.place_id AND p.campus_id = NEW.campus_id
)) OR (NEW.entrance_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM place_entrances e JOIN places p ON p.id = e.place_id
  WHERE e.id = NEW.entrance_id AND p.campus_id = NEW.campus_id
)) OR (NEW.floor_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM place_floors f JOIN places p ON p.id = f.place_id
  WHERE f.id = NEW.floor_id AND p.campus_id = NEW.campus_id
)) OR (NEW.entrance_id IS NOT NULL AND NEW.place_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM place_entrances e WHERE e.id = NEW.entrance_id AND e.place_id = NEW.place_id
)) OR (NEW.floor_id IS NOT NULL AND NEW.place_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM place_floors f WHERE f.id = NEW.floor_id AND f.place_id = NEW.place_id
))
BEGIN
  SELECT RAISE(ABORT, 'Navigation node references must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS navigation_node_tenant_guard_update
BEFORE UPDATE OF campus_id, place_id, entrance_id, floor_id ON navigation_nodes
WHEN (NEW.place_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM places p WHERE p.id = NEW.place_id AND p.campus_id = NEW.campus_id
)) OR (NEW.entrance_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM place_entrances e JOIN places p ON p.id = e.place_id
  WHERE e.id = NEW.entrance_id AND p.campus_id = NEW.campus_id
)) OR (NEW.floor_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM place_floors f JOIN places p ON p.id = f.place_id
  WHERE f.id = NEW.floor_id AND p.campus_id = NEW.campus_id
)) OR (NEW.entrance_id IS NOT NULL AND NEW.place_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM place_entrances e WHERE e.id = NEW.entrance_id AND e.place_id = NEW.place_id
)) OR (NEW.floor_id IS NOT NULL AND NEW.place_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM place_floors f WHERE f.id = NEW.floor_id AND f.place_id = NEW.place_id
))
BEGIN
  SELECT RAISE(ABORT, 'Navigation node references must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS navigation_path_tenant_guard_insert
BEFORE INSERT ON navigation_paths
WHEN NOT EXISTS (
  SELECT 1 FROM navigation_nodes n WHERE n.id = NEW.from_node_id AND n.campus_id = NEW.campus_id
) OR NOT EXISTS (
  SELECT 1 FROM navigation_nodes n WHERE n.id = NEW.to_node_id AND n.campus_id = NEW.campus_id
)
BEGIN
  SELECT RAISE(ABORT, 'Navigation path endpoints must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS navigation_path_tenant_guard_update
BEFORE UPDATE OF campus_id, from_node_id, to_node_id ON navigation_paths
WHEN NOT EXISTS (
  SELECT 1 FROM navigation_nodes n WHERE n.id = NEW.from_node_id AND n.campus_id = NEW.campus_id
) OR NOT EXISTS (
  SELECT 1 FROM navigation_nodes n WHERE n.id = NEW.to_node_id AND n.campus_id = NEW.campus_id
)
BEGIN
  SELECT RAISE(ABORT, 'Navigation path endpoints must belong to the same campus');
END;

CREATE TRIGGER IF NOT EXISTS navigation_publish_guard_insert
BEFORE INSERT ON navigation_paths
WHEN NEW.is_verified = 1 AND NEW.is_public = 1 AND (
  NOT EXISTS (SELECT 1 FROM navigation_nodes n WHERE n.id = NEW.from_node_id AND n.campus_id = NEW.campus_id AND n.is_verified = 1 AND n.is_public = 1)
  OR NOT EXISTS (SELECT 1 FROM navigation_nodes n WHERE n.id = NEW.to_node_id AND n.campus_id = NEW.campus_id AND n.is_verified = 1 AND n.is_public = 1)
  OR EXISTS (SELECT 1 FROM navigation_nodes n JOIN place_entrances e ON e.id = n.entrance_id WHERE n.id IN (NEW.from_node_id, NEW.to_node_id) AND (e.is_verified <> 1 OR e.is_public <> 1))
  OR EXISTS (SELECT 1 FROM navigation_nodes n JOIN place_floors f ON f.id = n.floor_id WHERE n.id IN (NEW.from_node_id, NEW.to_node_id) AND f.is_verified <> 1)
)
BEGIN
  SELECT RAISE(ABORT, 'A public verified path requires public verified endpoints');
END;

CREATE TRIGGER IF NOT EXISTS navigation_publish_guard_update
BEFORE UPDATE OF is_verified, is_public, from_node_id, to_node_id ON navigation_paths
WHEN NEW.is_verified = 1 AND NEW.is_public = 1 AND (
  NOT EXISTS (SELECT 1 FROM navigation_nodes n WHERE n.id = NEW.from_node_id AND n.campus_id = NEW.campus_id AND n.is_verified = 1 AND n.is_public = 1)
  OR NOT EXISTS (SELECT 1 FROM navigation_nodes n WHERE n.id = NEW.to_node_id AND n.campus_id = NEW.campus_id AND n.is_verified = 1 AND n.is_public = 1)
  OR EXISTS (SELECT 1 FROM navigation_nodes n JOIN place_entrances e ON e.id = n.entrance_id WHERE n.id IN (NEW.from_node_id, NEW.to_node_id) AND (e.is_verified <> 1 OR e.is_public <> 1))
  OR EXISTS (SELECT 1 FROM navigation_nodes n JOIN place_floors f ON f.id = n.floor_id WHERE n.id IN (NEW.from_node_id, NEW.to_node_id) AND f.is_verified <> 1)
)
BEGIN
  SELECT RAISE(ABORT, 'A public verified path requires public verified endpoints');
END;


CREATE TRIGGER IF NOT EXISTS place_alias_verify_guard_insert
BEFORE INSERT ON place_aliases
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified place alias requires reviewer and timestamp'); END;
CREATE TRIGGER IF NOT EXISTS place_alias_verify_guard_update
BEFORE UPDATE OF is_verified, verified_at, verified_by_email ON place_aliases
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified place alias requires reviewer and timestamp'); END;

CREATE TRIGGER IF NOT EXISTS navigation_node_verify_guard_insert
BEFORE INSERT ON navigation_nodes
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified navigation node requires reviewer and timestamp'); END;
CREATE TRIGGER IF NOT EXISTS navigation_node_verify_guard_update
BEFORE UPDATE OF is_verified, verified_at, verified_by_email ON navigation_nodes
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified navigation node requires reviewer and timestamp'); END;

CREATE TRIGGER IF NOT EXISTS navigation_path_verify_guard_insert
BEFORE INSERT ON navigation_paths
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified navigation path requires reviewer and timestamp'); END;
CREATE TRIGGER IF NOT EXISTS navigation_path_verify_guard_update
BEFORE UPDATE OF is_verified, verified_at, verified_by_email ON navigation_paths
WHEN NEW.is_verified = 1 AND (NEW.verified_at IS NULL OR NEW.verified_by_email IS NULL)
BEGIN SELECT RAISE(ABORT, 'Verified navigation path requires reviewer and timestamp'); END;


-- A public verified navigation node may not point to an unverified/private
-- entrance or an unverified floor, even before it is connected to a path.
CREATE TRIGGER IF NOT EXISTS navigation_node_public_child_guard_insert
BEFORE INSERT ON navigation_nodes
WHEN NEW.is_verified = 1 AND NEW.is_public = 1 AND (
  (NEW.entrance_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM place_entrances e WHERE e.id = NEW.entrance_id AND e.is_verified = 1 AND e.is_public = 1
  )) OR (NEW.floor_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM place_floors f WHERE f.id = NEW.floor_id AND f.is_verified = 1
  ))
)
BEGIN SELECT RAISE(ABORT, 'A public navigation node requires verified public entrance and floor references'); END;
CREATE TRIGGER IF NOT EXISTS navigation_node_public_child_guard_update
BEFORE UPDATE OF is_verified, is_public, entrance_id, floor_id ON navigation_nodes
WHEN NEW.is_verified = 1 AND NEW.is_public = 1 AND (
  (NEW.entrance_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM place_entrances e WHERE e.id = NEW.entrance_id AND e.is_verified = 1 AND e.is_public = 1
  )) OR (NEW.floor_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM place_floors f WHERE f.id = NEW.floor_id AND f.is_verified = 1
  ))
)
BEGIN SELECT RAISE(ABORT, 'A public navigation node requires verified public entrance and floor references'); END;
