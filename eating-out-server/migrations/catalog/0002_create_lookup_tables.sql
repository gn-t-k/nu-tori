ALTER TABLE shop_names ADD COLUMN evidence TEXT NOT NULL DEFAULT 'developer';

CREATE TABLE lookups (
  id INTEGER PRIMARY KEY,
  name_key TEXT NOT NULL,
  started_at INTEGER NOT NULL
);
CREATE INDEX lookups_name_key ON lookups (name_key);

CREATE TABLE lookup_shops (
  lookup_id INTEGER NOT NULL REFERENCES lookups (id) ON DELETE CASCADE,
  shop_id INTEGER NOT NULL REFERENCES shops (id),
  PRIMARY KEY (lookup_id, shop_id)
);

CREATE TABLE lookup_misses (
  lookup_id INTEGER PRIMARY KEY REFERENCES lookups (id),
  reason TEXT NOT NULL,
  missed_at INTEGER NOT NULL
);

CREATE TABLE ai_calls (
  id INTEGER PRIMARY KEY,
  purpose TEXT NOT NULL,
  model TEXT NOT NULL,
  called_at INTEGER NOT NULL
);
CREATE INDEX ai_calls_called_at ON ai_calls (called_at);

CREATE TABLE ai_call_usages (
  ai_call_id INTEGER PRIMARY KEY REFERENCES ai_calls (id),
  input_tokens INTEGER NOT NULL,
  output_tokens INTEGER NOT NULL
);
