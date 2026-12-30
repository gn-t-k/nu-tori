CREATE TABLE search_pages (
  search_id INTEGER NOT NULL REFERENCES searches (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  url TEXT NOT NULL,
  PRIMARY KEY (search_id, position)
);

CREATE TABLE search_page_readings (
  search_id INTEGER NOT NULL,
  position INTEGER NOT NULL,
  content_hash TEXT,
  failure_reason TEXT,
  PRIMARY KEY (search_id, position),
  FOREIGN KEY (search_id, position) REFERENCES search_pages (search_id, position) ON DELETE CASCADE
);

CREATE TABLE search_rows (
  id INTEGER PRIMARY KEY,
  search_id INTEGER NOT NULL,
  page_position INTEGER NOT NULL,
  section TEXT,
  name TEXT NOT NULL,
  size TEXT,
  energy_kcal REAL NOT NULL,
  protein_g REAL,
  fat_g REAL,
  carbohydrate_g REAL,
  salt_g REAL,
  FOREIGN KEY (search_id, page_position) REFERENCES search_page_readings (search_id, position) ON DELETE CASCADE
);
CREATE INDEX search_rows_search_id_page_position ON search_rows (search_id, page_position);

CREATE TABLE search_rejected_rows (
  id INTEGER PRIMARY KEY,
  search_id INTEGER NOT NULL,
  page_position INTEGER NOT NULL,
  name TEXT NOT NULL,
  size TEXT,
  reason TEXT NOT NULL,
  FOREIGN KEY (search_id, page_position) REFERENCES search_page_readings (search_id, position) ON DELETE CASCADE
);
CREATE INDEX search_rejected_rows_search_id_page_position ON search_rejected_rows (search_id, page_position);

CREATE TABLE search_ai_calls (
  ai_call_id INTEGER PRIMARY KEY REFERENCES ai_calls (id),
  search_id INTEGER NOT NULL REFERENCES searches (id) ON DELETE CASCADE
);
CREATE INDEX search_ai_calls_search_id ON search_ai_calls (search_id);

CREATE TABLE ai_call_estimates (
  ai_call_id INTEGER PRIMARY KEY REFERENCES ai_calls (id),
  input_tokens INTEGER NOT NULL,
  output_tokens INTEGER NOT NULL,
  web_search_count INTEGER NOT NULL
);

CREATE TABLE menu_pages (
  menu_id INTEGER NOT NULL REFERENCES menus (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  url TEXT NOT NULL,
  content_hash TEXT,
  PRIMARY KEY (menu_id, position)
);

ALTER TABLE ai_call_usages ADD COLUMN cache_read_input_tokens INTEGER NOT NULL DEFAULT 0;
ALTER TABLE ai_call_usages ADD COLUMN cache_creation_input_tokens INTEGER NOT NULL DEFAULT 0;
ALTER TABLE ai_call_usages ADD COLUMN web_search_count INTEGER NOT NULL DEFAULT 0;
