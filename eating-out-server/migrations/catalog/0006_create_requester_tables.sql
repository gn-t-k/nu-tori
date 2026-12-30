CREATE TABLE requester_starts (
  started_on TEXT NOT NULL,
  requester TEXT NOT NULL,
  kind TEXT NOT NULL,
  start_count INTEGER NOT NULL,
  PRIMARY KEY (started_on, requester, kind)
) WITHOUT ROWID;

CREATE TABLE lookup_requesters (
  lookup_id INTEGER PRIMARY KEY REFERENCES lookups (id) ON DELETE CASCADE,
  requester TEXT NOT NULL
);
