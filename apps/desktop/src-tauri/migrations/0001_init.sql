-- ---------------------------------------------------------------------------
-- Seikai - 0001 initial schema
--
-- Conventions
--   * STRICT tables (SQLite 3.37+) so a wrong type fails loudly.
--   * All timestamps are INTEGER unix seconds, UTC (matches Steam unlocktime).
--   * Booleans are INTEGER 0/1 with CHECK constraints.
--   * Reference data (game, achievement_definition) never cascades from an
--     account; user-owned data always cascades from account.
--   * progress_snapshot is append-only history, never overwritten.
-- ---------------------------------------------------------------------------

-- identity ------------------------------------------------------------------

CREATE TABLE account (
  id              INTEGER PRIMARY KEY,
  steamid64       TEXT    NOT NULL UNIQUE CHECK (length(steamid64) = 17),
  persona_name    TEXT    NOT NULL,
  avatar_hash     TEXT,
  profile_url     TEXT,
  visibility      TEXT    NOT NULL DEFAULT 'unknown'
                          CHECK (visibility IN ('public', 'friends', 'private', 'unknown')),
  is_active       INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  linked_at       INTEGER NOT NULL,
  last_synced_at  INTEGER
) STRICT;

CREATE TABLE auth_session (
  id                 INTEGER PRIMARY KEY,
  account_id         INTEGER NOT NULL REFERENCES account (id) ON DELETE CASCADE,
  device_id          TEXT    NOT NULL UNIQUE,
  access_expires_at  INTEGER,
  refresh_expires_at INTEGER,
  created_at         INTEGER NOT NULL,
  last_used_at       INTEGER,
  revoked_at         INTEGER
) STRICT;

-- catalogue -----------------------------------------------------------------

CREATE TABLE game (
  appid               INTEGER PRIMARY KEY,
  name                TEXT    NOT NULL,
  type                TEXT,
  is_free             INTEGER NOT NULL DEFAULT 0 CHECK (is_free IN (0, 1)),
  short_description   TEXT,
  header_image_url    TEXT,
  icon_hash           TEXT,
  logo_hash           TEXT,
  developers          TEXT,
  publishers          TEXT,
  release_date        TEXT,
  has_achievements    INTEGER NOT NULL DEFAULT 0 CHECK (has_achievements IN (0, 1)),
  achievement_total   INTEGER,
  metadata_source     TEXT    NOT NULL DEFAULT 'steam_web_api',
  metadata_fetched_at INTEGER,
  schema_fetched_at   INTEGER
) STRICT;

CREATE TABLE owned_game (
  account_id                  INTEGER NOT NULL REFERENCES account (id) ON DELETE CASCADE,
  appid                       INTEGER NOT NULL REFERENCES game (appid) ON DELETE CASCADE,
  playtime_forever_min        INTEGER NOT NULL DEFAULT 0,
  playtime_2weeks_min         INTEGER,
  playtime_windows_min        INTEGER,
  playtime_disconnected_min   INTEGER,
  last_played_at              INTEGER,
  has_community_visible_stats INTEGER NOT NULL DEFAULT 0
                              CHECK (has_community_visible_stats IN (0, 1)),
  is_hidden                   INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1)),
  first_seen_at               INTEGER NOT NULL,
  last_synced_at              INTEGER NOT NULL,
  PRIMARY KEY (account_id, appid)
) STRICT;

CREATE TABLE achievement_definition (
  appid          INTEGER NOT NULL REFERENCES game (appid) ON DELETE CASCADE,
  api_name       TEXT    NOT NULL,
  display_name   TEXT    NOT NULL DEFAULT '',
  description    TEXT    NOT NULL DEFAULT '',
  is_hidden      INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1)),
  icon_url       TEXT,
  icon_gray_url  TEXT,
  default_value  INTEGER NOT NULL DEFAULT 0,
  first_seen_at  INTEGER NOT NULL,
  last_seen_at   INTEGER NOT NULL,
  is_retired     INTEGER NOT NULL DEFAULT 0 CHECK (is_retired IN (0, 1)),
  PRIMARY KEY (appid, api_name)
) STRICT;

CREATE TABLE achievement_rarity (
  appid        INTEGER NOT NULL REFERENCES game (appid) ON DELETE CASCADE,
  api_name     TEXT    NOT NULL,
  percent      REAL    NOT NULL CHECK (percent BETWEEN 0 AND 100),
  rarity_bucket TEXT   CHECK (rarity_bucket IN ('common', 'uncommon', 'rare', 'very_rare', 'ultra_rare')),
  fetched_at   INTEGER NOT NULL,
  PRIMARY KEY (appid, api_name)
) STRICT;

-- player state ----------------------------------------------------------------

CREATE TABLE player_achievement (
  account_id        INTEGER NOT NULL REFERENCES account (id) ON DELETE CASCADE,
  appid             INTEGER NOT NULL,
  api_name          TEXT    NOT NULL,
  is_unlocked       INTEGER NOT NULL CHECK (is_unlocked IN (0, 1)),
  -- NULL when locked. Steam returns unlocktime = 0 for locked achievements,
  -- which is normalised to NULL on ingest so "unknown" and "locked" stay distinct.
  unlocked_at       INTEGER,
  first_observed_at INTEGER NOT NULL,
  last_observed_at  INTEGER NOT NULL,
  source            TEXT    NOT NULL DEFAULT 'steam_web_api',
  PRIMARY KEY (account_id, appid, api_name)
) STRICT;

CREATE TABLE player_stat (
  account_id INTEGER NOT NULL REFERENCES account (id) ON DELETE CASCADE,
  appid      INTEGER NOT NULL,
  stat_name  TEXT    NOT NULL,
  value_num  REAL,
  value_raw  TEXT,
  fetched_at INTEGER NOT NULL,
  source     TEXT    NOT NULL DEFAULT 'steam_web_api',
  PRIMARY KEY (account_id, appid, stat_name)
) STRICT;

-- tracking --------------------------------------------------------------------

-- The ONLY path from a Steam stat to an achievement progress number.
-- No rule => no progress value. This is the schema-level guarantee that Seikai
-- cannot fabricate progress.
CREATE TABLE stat_achievement_rule (
  id            INTEGER PRIMARY KEY,
  appid         INTEGER NOT NULL REFERENCES game (appid) ON DELETE CASCADE,
  api_name      TEXT    NOT NULL,
  stat_name     TEXT    NOT NULL,
  comparator    TEXT    NOT NULL DEFAULT '>=' CHECK (comparator IN ('>=', '<=', '==')),
  target_value  REAL    NOT NULL,
  transform     TEXT    NOT NULL DEFAULT 'identity'
                        CHECK (transform IN ('identity', 'count_true', 'sum', 'per_hour')),
  unit_label    TEXT,
  confidence    TEXT    NOT NULL CHECK (confidence IN ('verified', 'detected', 'estimated')),
  declared_by   TEXT    NOT NULL,
  created_at    INTEGER NOT NULL,
  UNIQUE (appid, api_name, stat_name)
) STRICT;

CREATE TABLE game_integration (
  id           TEXT    PRIMARY KEY,
  appid        INTEGER NOT NULL REFERENCES game (appid) ON DELETE CASCADE,
  display_name TEXT    NOT NULL,
  version      TEXT    NOT NULL,
  status       TEXT    NOT NULL CHECK (status IN ('enabled', 'disabled', 'unsupported', 'error')),
  capabilities TEXT    NOT NULL,
  config       TEXT,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
) STRICT;

CREATE TABLE tracked_achievement (
  id             INTEGER PRIMARY KEY,
  account_id     INTEGER NOT NULL REFERENCES account (id) ON DELETE CASCADE,
  appid          INTEGER NOT NULL,
  api_name       TEXT    NOT NULL,
  is_pinned      INTEGER NOT NULL DEFAULT 1 CHECK (is_pinned IN (0, 1)),
  sort_order     INTEGER NOT NULL DEFAULT 0,
  status         TEXT    NOT NULL DEFAULT 'active'
                         CHECK (status IN ('active', 'completed', 'abandoned')),
  target_note    TEXT,
  manual_current REAL,
  manual_target  REAL,
  manual_unit    TEXT,
  target_date    INTEGER,
  created_at     INTEGER NOT NULL,
  updated_at     INTEGER NOT NULL,
  UNIQUE (account_id, appid, api_name)
) STRICT;

-- sessions & history -----------------------------------------------------------

CREATE TABLE game_session (
  id               INTEGER PRIMARY KEY,
  account_id       INTEGER NOT NULL REFERENCES account (id) ON DELETE CASCADE,
  appid            INTEGER NOT NULL REFERENCES game (appid) ON DELETE CASCADE,
  started_at       INTEGER NOT NULL,
  ended_at         INTEGER,
  duration_sec     INTEGER,
  detection_source TEXT    NOT NULL CHECK (detection_source IN ('steam_registry', 'process', 'manual')),
  close_reason     TEXT    CHECK (close_reason IN ('exited', 'app_closed', 'replaced', 'timeout', 'error'))
) STRICT;

CREATE TABLE progress_snapshot (
  id            INTEGER PRIMARY KEY,
  account_id    INTEGER NOT NULL REFERENCES account (id) ON DELETE CASCADE,
  appid         INTEGER NOT NULL,
  api_name      TEXT,
  current_value REAL    NOT NULL,
  target_value  REAL,
  unit          TEXT,
  source        TEXT    NOT NULL
                        CHECK (source IN ('steam_achievement', 'steam_stat', 'game_adapter', 'manual', 'estimate')),
  confidence    TEXT    NOT NULL CHECK (confidence IN ('verified', 'detected', 'manual', 'estimated')),
  session_id    INTEGER REFERENCES game_session (id) ON DELETE SET NULL,
  evidence      TEXT,
  observed_at   INTEGER NOT NULL
) STRICT;

CREATE TABLE session_event (
  id          INTEGER PRIMARY KEY,
  session_id  INTEGER NOT NULL REFERENCES game_session (id) ON DELETE CASCADE,
  kind        TEXT    NOT NULL CHECK (kind IN ('started', 'progress', 'unlock', 'error', 'ended')),
  payload     TEXT,
  occurred_at INTEGER NOT NULL
) STRICT;

CREATE TABLE achievement_event (
  id             INTEGER PRIMARY KEY,
  account_id     INTEGER NOT NULL REFERENCES account (id) ON DELETE CASCADE,
  appid          INTEGER NOT NULL,
  api_name       TEXT    NOT NULL,
  kind           TEXT    NOT NULL CHECK (kind IN ('unlocked', 'relocked', 'milestone')),
  previous_value REAL,
  new_value      REAL,
  occurred_at    INTEGER NOT NULL,
  source         TEXT    NOT NULL,
  evidence       TEXT
) STRICT;

-- user content ----------------------------------------------------------------

CREATE TABLE note (
  id         INTEGER PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES account (id) ON DELETE CASCADE,
  appid      INTEGER NOT NULL,
  api_name   TEXT,
  body       TEXT    NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;

CREATE TABLE wishlist (
  account_id INTEGER NOT NULL REFERENCES account (id) ON DELETE CASCADE,
  appid      INTEGER NOT NULL,
  added_at   INTEGER NOT NULL,
  note       TEXT,
  PRIMARY KEY (account_id, appid)
) STRICT;

-- operations ------------------------------------------------------------------

CREATE TABLE api_call_log (
  id          INTEGER PRIMARY KEY,
  endpoint    TEXT    NOT NULL,
  appid       INTEGER,
  http_status INTEGER,
  duration_ms INTEGER,
  cache_hit   INTEGER NOT NULL DEFAULT 0 CHECK (cache_hit IN (0, 1)),
  called_at   INTEGER NOT NULL,
  quota_day   TEXT    NOT NULL
) STRICT;

CREATE TABLE cache_entry (
  key          TEXT    PRIMARY KEY,
  payload      BLOB    NOT NULL,
  content_type TEXT,
  fetched_at   INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL
) STRICT;

-- indexes ---------------------------------------------------------------------

CREATE INDEX idx_owned_game_recent ON owned_game (account_id, last_played_at DESC);
CREATE INDEX idx_ach_def_game      ON achievement_definition (appid, is_retired);
CREATE INDEX idx_player_ach_locked ON player_achievement (account_id, appid, is_unlocked);
CREATE INDEX idx_player_ach_unlock ON player_achievement (account_id, unlocked_at DESC)
  WHERE is_unlocked = 1;
CREATE INDEX idx_rarity_percent    ON achievement_rarity (appid, percent);
CREATE INDEX idx_snapshot_series   ON progress_snapshot (account_id, appid, api_name, observed_at DESC);
CREATE INDEX idx_tracked_pinned    ON tracked_achievement (account_id, is_pinned, sort_order);
CREATE INDEX idx_session_game      ON game_session (account_id, appid, started_at DESC);
CREATE INDEX idx_session_open      ON game_session (account_id) WHERE ended_at IS NULL;
CREATE INDEX idx_event_time        ON achievement_event (account_id, occurred_at DESC);
CREATE INDEX idx_api_log_day       ON api_call_log (quota_day, endpoint);
CREATE INDEX idx_cache_expiry      ON cache_entry (expires_at);
