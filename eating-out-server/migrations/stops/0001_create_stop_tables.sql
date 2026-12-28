-- target は、scope が service なら空、domain ならそろえたドメイン、shop ならそろえた店の正式な名前
CREATE TABLE stops (
  id INTEGER PRIMARY KEY,
  scope TEXT NOT NULL,
  target TEXT NOT NULL,
  reason TEXT NOT NULL,
  stopped_at INTEGER NOT NULL
);
CREATE INDEX stops_scope_target ON stops (scope, target);

CREATE TABLE stop_ends (
  stop_id INTEGER PRIMARY KEY REFERENCES stops (id),
  ended_at INTEGER NOT NULL
);
