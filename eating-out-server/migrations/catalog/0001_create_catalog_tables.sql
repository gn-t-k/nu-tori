-- どの表も足すだけで、書き換えない。店の値を消すのは erase だけで、checks・searches・menus の店の行を消すと、子孫は外部キーの CASCADE で消える
CREATE TABLE shops (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE shop_domains (
  shop_id INTEGER NOT NULL REFERENCES shops (id),
  domain TEXT NOT NULL,
  evidence TEXT NOT NULL,
  learned_at INTEGER NOT NULL,
  PRIMARY KEY (shop_id, domain)
);

CREATE TABLE shop_names (
  name_key TEXT PRIMARY KEY,
  shop_id INTEGER NOT NULL REFERENCES shops (id),
  learned_at INTEGER NOT NULL
);
CREATE INDEX shop_names_shop_id ON shop_names (shop_id);

CREATE TABLE searches (
  id INTEGER PRIMARY KEY,
  shop_id INTEGER NOT NULL REFERENCES shops (id),
  started_at INTEGER NOT NULL
);
CREATE INDEX searches_shop_id_started_at ON searches (shop_id, started_at);

CREATE TABLE search_findings (
  search_id INTEGER PRIMARY KEY REFERENCES searches (id) ON DELETE CASCADE,
  source_url TEXT NOT NULL,
  found_at INTEGER NOT NULL
);

CREATE TABLE search_misses (
  search_id INTEGER PRIMARY KEY REFERENCES searches (id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  missed_at INTEGER NOT NULL
);

CREATE TABLE menus (
  id INTEGER PRIMARY KEY,
  shop_id INTEGER NOT NULL REFERENCES shops (id),
  content_hash TEXT NOT NULL,
  read_at INTEGER NOT NULL,
  UNIQUE (id, shop_id)
);
CREATE INDEX menus_shop_id_read_at ON menus (shop_id, read_at);

CREATE TABLE menu_items (
  id INTEGER PRIMARY KEY,
  menu_id INTEGER NOT NULL REFERENCES menus (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  section TEXT,
  name TEXT NOT NULL
);
CREATE INDEX menu_items_menu_id ON menu_items (menu_id);

CREATE TABLE menu_item_sizes (
  id INTEGER PRIMARY KEY,
  menu_item_id INTEGER NOT NULL REFERENCES menu_items (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  size TEXT,
  energy_kcal REAL NOT NULL,
  protein_g REAL,
  fat_g REAL,
  carbohydrate_g REAL,
  salt_g REAL
);
CREATE INDEX menu_item_sizes_menu_item_id ON menu_item_sizes (menu_item_id);

CREATE TABLE menu_item_size_nutrients (
  id INTEGER PRIMARY KEY,
  menu_item_size_id INTEGER NOT NULL REFERENCES menu_item_sizes (id) ON DELETE CASCADE,
  nutrient TEXT NOT NULL,
  amount REAL NOT NULL,
  unit TEXT NOT NULL
);
CREATE INDEX menu_item_size_nutrients_menu_item_size_id ON menu_item_size_nutrients (menu_item_size_id);

CREATE TABLE menu_rejected_sizes (
  id INTEGER PRIMARY KEY,
  menu_id INTEGER NOT NULL REFERENCES menus (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  size TEXT,
  reason TEXT NOT NULL
);
CREATE INDEX menu_rejected_sizes_menu_id ON menu_rejected_sizes (menu_id);

CREATE TABLE menu_retractions (
  menu_id INTEGER PRIMARY KEY REFERENCES menus (id) ON DELETE CASCADE,
  retracted_at INTEGER NOT NULL
);

CREATE TABLE checks (
  id INTEGER PRIMARY KEY,
  shop_id INTEGER NOT NULL REFERENCES shops (id),
  source_url TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  UNIQUE (id, shop_id)
);
CREATE INDEX checks_shop_id_started_at ON checks (shop_id, started_at);

-- shop_id は、別の店の表を指せないようにするため
CREATE TABLE check_confirmations (
  check_id INTEGER PRIMARY KEY,
  shop_id INTEGER NOT NULL,
  menu_id INTEGER NOT NULL,
  confirmed_at INTEGER NOT NULL,
  FOREIGN KEY (check_id, shop_id) REFERENCES checks (id, shop_id) ON DELETE CASCADE,
  FOREIGN KEY (menu_id, shop_id) REFERENCES menus (id, shop_id) ON DELETE CASCADE
);
CREATE INDEX check_confirmations_shop_id_confirmed_at ON check_confirmations (shop_id, confirmed_at);

CREATE TABLE check_failures (
  check_id INTEGER PRIMARY KEY REFERENCES checks (id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  failed_at INTEGER NOT NULL
);

CREATE TABLE check_rejected_contents (
  check_id INTEGER PRIMARY KEY REFERENCES checks (id) ON DELETE CASCADE,
  content_hash TEXT NOT NULL,
  reader_version INTEGER NOT NULL
);
