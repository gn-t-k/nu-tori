CREATE TABLE sync_plugin_request_logs (
  sync_request_log_id TEXT PRIMARY KEY REFERENCES sync_request_logs (id),
  oauth_client_id TEXT NOT NULL
);

CREATE TABLE dish_initial_quantities (
  dish_id TEXT PRIMARY KEY REFERENCES dishes (id) ON DELETE CASCADE,
  quantity REAL NOT NULL,
  unit TEXT NOT NULL,
  quantity_source TEXT NOT NULL
);

CREATE TABLE initial_ingredients (
  ingredient_id TEXT PRIMARY KEY REFERENCES ingredients (id) ON DELETE CASCADE,
  quantity_source TEXT NOT NULL
);
