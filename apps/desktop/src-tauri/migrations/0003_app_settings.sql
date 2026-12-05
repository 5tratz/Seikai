-- 0003 - key/value settings for the app itself.
--
-- Kept in SQLite (not Credential Manager) because none of it is secret:
-- tracking on/off, poll cadence, notification preferences.

CREATE TABLE app_setting (
  key        TEXT    PRIMARY KEY,
  value      TEXT    NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
