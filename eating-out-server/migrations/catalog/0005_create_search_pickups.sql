CREATE TABLE search_pickups (
  search_id INTEGER PRIMARY KEY REFERENCES searches (id) ON DELETE CASCADE,
  picked_up_at INTEGER NOT NULL
);

INSERT INTO search_pickups (search_id, picked_up_at) SELECT id, started_at FROM searches;
