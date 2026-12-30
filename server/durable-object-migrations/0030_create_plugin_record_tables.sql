CREATE TABLE sync_plugin_request_logs (
  sync_request_log_id TEXT PRIMARY KEY REFERENCES sync_push_logs (sync_request_log_id),
  oauth_client_id TEXT NOT NULL
);

CREATE TABLE read_dish_quantities (
  dish_id TEXT PRIMARY KEY REFERENCES dishes (id) ON DELETE CASCADE,
  quantity REAL NOT NULL,
  unit TEXT NOT NULL
);

CREATE TABLE read_ingredients (
  ingredient_id TEXT PRIMARY KEY REFERENCES ingredients (id) ON DELETE CASCADE
);
