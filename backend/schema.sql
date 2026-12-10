-- Spacedronia Blueprints D1 Schema (SQLite)
-- Zero-cost design: stores compact verified JSON + resized PNG/WebP thumbnails directly in D1
-- so no R2 billing/credit card is needed.

CREATE TABLE IF NOT EXISTS blueprints (
  id TEXT PRIMARY KEY,
  ship_name TEXT NOT NULL,
  ship_name_lower TEXT NOT NULL,
  creator_name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  blueprint_json TEXT NOT NULL,
  thumb_mime TEXT NOT NULL,
  thumb_base64 TEXT NOT NULL,
  part_count INTEGER NOT NULL DEFAULT 0,
  subgrid_count INTEGER NOT NULL DEFAULT 1,
  version INTEGER NOT NULL DEFAULT 2,
  upvotes INTEGER NOT NULL DEFAULT 0,
  downvotes INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  downloads INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_blueprints_score ON blueprints (score DESC, upvotes DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_blueprints_created ON blueprints (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_blueprints_name ON blueprints (ship_name_lower ASC);

CREATE TABLE IF NOT EXISTS blueprint_votes (
  blueprint_id TEXT NOT NULL,
  voter_hash TEXT NOT NULL,
  vote INTEGER NOT NULL CHECK (vote IN (-1, 1)),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (blueprint_id, voter_hash),
  FOREIGN KEY (blueprint_id) REFERENCES blueprints (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS upload_rate_limits (
  ip_hash TEXT NOT NULL,
  window_hour INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (ip_hash, window_hour)
);
