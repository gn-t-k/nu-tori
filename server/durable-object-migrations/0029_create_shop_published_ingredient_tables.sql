CREATE TABLE shop_published_ingredients (
  ingredient_id TEXT PRIMARY KEY REFERENCES ingredients (id) ON DELETE CASCADE,
  shop TEXT NOT NULL,
  item TEXT NOT NULL,
  section TEXT,
  size TEXT,
  url TEXT NOT NULL,
  checked_at INTEGER NOT NULL,
  values_changed_at INTEGER NOT NULL
);

CREATE TABLE corrected_dish_snapshot_shop_published_ingredients (
  ai_utterance_id TEXT NOT NULL,
  ingredient_id TEXT NOT NULL,
  shop TEXT NOT NULL,
  item TEXT NOT NULL,
  section TEXT,
  size TEXT,
  url TEXT NOT NULL,
  checked_at INTEGER NOT NULL,
  values_changed_at INTEGER NOT NULL,
  PRIMARY KEY (ai_utterance_id, ingredient_id),
  FOREIGN KEY (ai_utterance_id, ingredient_id)
    REFERENCES corrected_dish_snapshot_ingredients (ai_utterance_id, ingredient_id)
    ON DELETE CASCADE
);
