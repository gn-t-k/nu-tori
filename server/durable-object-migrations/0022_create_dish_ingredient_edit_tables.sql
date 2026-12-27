CREATE TABLE added_ingredients (
  ingredient_id TEXT PRIMARY KEY REFERENCES ingredients (id) ON DELETE CASCADE,
  quantity_source TEXT NOT NULL
);

CREATE TABLE entered_nutrient_ingredients (
  ingredient_id TEXT PRIMARY KEY REFERENCES ingredients (id) ON DELETE CASCADE,
  basis_grams REAL NOT NULL
);

CREATE TABLE dish_ingredient_addition_schedules (
  estimation_schedule_id TEXT PRIMARY KEY
    REFERENCES dish_estimation_schedules (estimation_schedule_id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  amount TEXT
);

CREATE TABLE dish_ingredient_edits (
  sync_write_receipt_id TEXT PRIMARY KEY REFERENCES sync_write_receipts (id),
  dish_id TEXT NOT NULL REFERENCES dishes (id) ON DELETE CASCADE,
  version_increment INTEGER NOT NULL
);

CREATE INDEX dish_ingredient_edits_dish_id ON dish_ingredient_edits (dish_id);
