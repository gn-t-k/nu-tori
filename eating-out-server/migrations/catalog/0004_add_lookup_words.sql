ALTER TABLE lookups ADD COLUMN words TEXT;
CREATE INDEX lookups_started_at ON lookups (started_at);
