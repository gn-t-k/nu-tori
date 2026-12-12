-- いつもの料理から写して作った料理と、写した材料の表を足す（#1254 の Schema changes）。
-- どの表も dishes から ON DELETE CASCADE で消える。1つ前の版のコードは、この表を知らずに料理を消すため

CREATE TABLE dish_copies (
  dish_id TEXT PRIMARY KEY REFERENCES dishes (id) ON DELETE CASCADE,
  source_dish_id TEXT NOT NULL,
  sync_write_receipt_id TEXT NOT NULL REFERENCES sync_write_receipts (id)
);

CREATE TABLE dish_copy_quantities (
  dish_id TEXT PRIMARY KEY REFERENCES dish_copies (dish_id) ON DELETE CASCADE,
  quantity REAL NOT NULL,
  unit TEXT NOT NULL,
  quantity_source TEXT NOT NULL
);

CREATE TABLE copied_ingredients (
  id TEXT PRIMARY KEY,
  dish_id TEXT NOT NULL REFERENCES dish_copies (dish_id) ON DELETE CASCADE,
  source_ingredient_id TEXT NOT NULL,
  name TEXT NOT NULL,
  quantity REAL NOT NULL,
  quantity_source TEXT NOT NULL,
  unit TEXT NOT NULL,
  edible_grams_per_unit REAL NOT NULL,
  position_in_dish INTEGER NOT NULL
);

CREATE INDEX copied_ingredients_dish_id ON copied_ingredients (dish_id, position_in_dish);

CREATE TABLE food_composition_copied_ingredients (
  copied_ingredient_id TEXT PRIMARY KEY REFERENCES copied_ingredients (id) ON DELETE CASCADE,
  food_number TEXT NOT NULL
);

CREATE TABLE nutrition_label_copied_ingredients (
  copied_ingredient_id TEXT PRIMARY KEY REFERENCES copied_ingredients (id) ON DELETE CASCADE,
  label_basis_grams REAL NOT NULL
);

CREATE TABLE copied_ingredient_nutrients (
  id TEXT PRIMARY KEY,
  copied_ingredient_id TEXT NOT NULL REFERENCES copied_ingredients (id) ON DELETE CASCADE,
  nutrient TEXT NOT NULL,
  amount_per_basis REAL NOT NULL
);

CREATE UNIQUE INDEX copied_ingredient_nutrients_nutrient
  ON copied_ingredient_nutrients (copied_ingredient_id, nutrient);

CREATE TABLE dish_quantity_correction_copied_ingredients (
  sync_write_receipt_id TEXT NOT NULL
    REFERENCES dish_quantity_corrections (sync_write_receipt_id) ON DELETE CASCADE,
  copied_ingredient_id TEXT NOT NULL REFERENCES copied_ingredients (id) ON DELETE CASCADE,
  quantity REAL NOT NULL,
  PRIMARY KEY (sync_write_receipt_id, copied_ingredient_id)
);

CREATE INDEX dish_quantity_correction_copied_ingredients_copied_ingredient_id
  ON dish_quantity_correction_copied_ingredients (copied_ingredient_id);
