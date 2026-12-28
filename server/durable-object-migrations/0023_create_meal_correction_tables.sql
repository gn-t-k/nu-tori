CREATE TABLE meal_correction_requests (
  sent_text_id TEXT PRIMARY KEY REFERENCES sent_texts (id)
);

CREATE TABLE ai_utterance_meal_corrections (
  ai_utterance_id TEXT NOT NULL REFERENCES ai_utterances (reply_generation_id),
  position_in_utterance INTEGER NOT NULL,
  correction_type TEXT NOT NULL,
  meal_id TEXT NOT NULL,
  dish_id TEXT NOT NULL,
  target_name TEXT NOT NULL,
  PRIMARY KEY (ai_utterance_id, position_in_utterance)
);

CREATE TABLE ai_utterance_meal_correction_ingredients (
  ai_utterance_id TEXT NOT NULL,
  position_in_utterance INTEGER NOT NULL,
  ingredient_id TEXT NOT NULL,
  dish_name TEXT NOT NULL,
  PRIMARY KEY (ai_utterance_id, position_in_utterance),
  FOREIGN KEY (ai_utterance_id, position_in_utterance)
    REFERENCES ai_utterance_meal_corrections (ai_utterance_id, position_in_utterance)
);

CREATE TABLE ai_utterance_meal_correction_quantities (
  ai_utterance_id TEXT NOT NULL,
  position_in_utterance INTEGER NOT NULL,
  unit TEXT NOT NULL,
  from_quantity REAL NOT NULL,
  to_quantity REAL NOT NULL,
  PRIMARY KEY (ai_utterance_id, position_in_utterance),
  FOREIGN KEY (ai_utterance_id, position_in_utterance)
    REFERENCES ai_utterance_meal_corrections (ai_utterance_id, position_in_utterance)
);

CREATE TABLE ai_utterance_meal_correction_names (
  ai_utterance_id TEXT NOT NULL,
  position_in_utterance INTEGER NOT NULL,
  to_name TEXT NOT NULL,
  PRIMARY KEY (ai_utterance_id, position_in_utterance),
  FOREIGN KEY (ai_utterance_id, position_in_utterance)
    REFERENCES ai_utterance_meal_corrections (ai_utterance_id, position_in_utterance)
);

CREATE TABLE ai_utterance_meal_correction_undos (
  ai_utterance_id TEXT PRIMARY KEY REFERENCES ai_utterances (reply_generation_id),
  sync_write_receipt_id TEXT NOT NULL REFERENCES sync_write_receipts (id)
);

CREATE TABLE corrected_dish_snapshots (
  ai_utterance_id TEXT NOT NULL REFERENCES ai_utterances (reply_generation_id),
  dish_id TEXT NOT NULL,
  meal_id TEXT NOT NULL REFERENCES meals (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  position_in_meal INTEGER NOT NULL,
  PRIMARY KEY (ai_utterance_id, dish_id)
);

CREATE INDEX corrected_dish_snapshots_dish_id ON corrected_dish_snapshots (dish_id);

CREATE INDEX corrected_dish_snapshots_meal_id ON corrected_dish_snapshots (meal_id);

CREATE TABLE corrected_dish_snapshot_quantities (
  ai_utterance_id TEXT NOT NULL,
  dish_id TEXT NOT NULL,
  quantity REAL NOT NULL,
  unit TEXT NOT NULL,
  quantity_source TEXT NOT NULL,
  PRIMARY KEY (ai_utterance_id, dish_id),
  FOREIGN KEY (ai_utterance_id, dish_id)
    REFERENCES corrected_dish_snapshots (ai_utterance_id, dish_id) ON DELETE CASCADE
);

CREATE TABLE corrected_dish_snapshot_edit_counts (
  ai_utterance_id TEXT NOT NULL,
  dish_id TEXT NOT NULL,
  corrected_edit_count INTEGER NOT NULL,
  PRIMARY KEY (ai_utterance_id, dish_id),
  FOREIGN KEY (ai_utterance_id, dish_id)
    REFERENCES corrected_dish_snapshots (ai_utterance_id, dish_id) ON DELETE CASCADE
);

CREATE TABLE corrected_dish_snapshot_ingredients (
  ai_utterance_id TEXT NOT NULL,
  ingredient_id TEXT NOT NULL,
  dish_id TEXT NOT NULL,
  name TEXT NOT NULL,
  quantity REAL NOT NULL,
  quantity_source TEXT NOT NULL,
  unit TEXT NOT NULL,
  edible_grams_per_unit REAL NOT NULL,
  position_in_dish INTEGER NOT NULL,
  added_by_user INTEGER NOT NULL,
  PRIMARY KEY (ai_utterance_id, ingredient_id),
  FOREIGN KEY (ai_utterance_id, dish_id)
    REFERENCES corrected_dish_snapshots (ai_utterance_id, dish_id) ON DELETE CASCADE
);

CREATE INDEX corrected_dish_snapshot_ingredients_dish_id
  ON corrected_dish_snapshot_ingredients (ai_utterance_id, dish_id);

CREATE TABLE corrected_dish_snapshot_food_composition_ingredients (
  ai_utterance_id TEXT NOT NULL,
  ingredient_id TEXT NOT NULL,
  food_number TEXT NOT NULL,
  PRIMARY KEY (ai_utterance_id, ingredient_id),
  FOREIGN KEY (ai_utterance_id, ingredient_id)
    REFERENCES corrected_dish_snapshot_ingredients (ai_utterance_id, ingredient_id)
    ON DELETE CASCADE
);

CREATE TABLE corrected_dish_snapshot_nutrition_label_ingredients (
  ai_utterance_id TEXT NOT NULL,
  ingredient_id TEXT NOT NULL,
  label_basis_grams REAL NOT NULL,
  PRIMARY KEY (ai_utterance_id, ingredient_id),
  FOREIGN KEY (ai_utterance_id, ingredient_id)
    REFERENCES corrected_dish_snapshot_ingredients (ai_utterance_id, ingredient_id)
    ON DELETE CASCADE
);

CREATE TABLE corrected_dish_snapshot_entered_nutrient_ingredients (
  ai_utterance_id TEXT NOT NULL,
  ingredient_id TEXT NOT NULL,
  basis_grams REAL NOT NULL,
  PRIMARY KEY (ai_utterance_id, ingredient_id),
  FOREIGN KEY (ai_utterance_id, ingredient_id)
    REFERENCES corrected_dish_snapshot_ingredients (ai_utterance_id, ingredient_id)
    ON DELETE CASCADE
);

CREATE TABLE corrected_dish_snapshot_ingredient_nutrients (
  ai_utterance_id TEXT NOT NULL,
  ingredient_id TEXT NOT NULL,
  nutrient TEXT NOT NULL,
  amount_per_basis REAL NOT NULL,
  PRIMARY KEY (ai_utterance_id, ingredient_id, nutrient),
  FOREIGN KEY (ai_utterance_id, ingredient_id)
    REFERENCES corrected_dish_snapshot_ingredients (ai_utterance_id, ingredient_id)
    ON DELETE CASCADE
);
