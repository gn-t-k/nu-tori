-- ingredients.estimation_id は外部キーに使っていて DROP COLUMN で落とせず、外部キーも変えられないので、表を作り直す。
-- 移行のトランザクションの中では PRAGMA foreign_keys = OFF が効かないので、0007 と同じく
-- 写しに移す → 子から DROP → 親から CREATE → 親から写し戻す → 写しを DROP の順にする。

CREATE TABLE migration_0016_ingredients AS
SELECT id, dish_id, name, quantity, unit, edible_grams_per_unit, position_in_dish FROM ingredients
UNION ALL
SELECT id, dish_id, name, quantity, unit, edible_grams_per_unit, position_in_dish
FROM copied_ingredients;

CREATE TABLE migration_0016_estimated_ingredients AS
SELECT id AS ingredient_id, dish_id, estimation_id FROM ingredients;

CREATE TABLE migration_0016_copied_ingredients AS
SELECT id AS ingredient_id, dish_id, source_ingredient_id, quantity_source FROM copied_ingredients;

CREATE TABLE migration_0016_food_composition_ingredients AS
SELECT ingredient_id, food_number FROM food_composition_ingredients
UNION ALL
SELECT copied_ingredient_id, food_number FROM food_composition_copied_ingredients;

CREATE TABLE migration_0016_nutrition_label_ingredients AS
SELECT ingredient_id, label_basis_grams FROM nutrition_label_ingredients
UNION ALL
SELECT copied_ingredient_id, label_basis_grams FROM nutrition_label_copied_ingredients;

CREATE TABLE migration_0016_ingredient_nutrients AS
SELECT id, ingredient_id, nutrient, amount_per_basis FROM ingredient_nutrients
UNION ALL
SELECT id, copied_ingredient_id, nutrient, amount_per_basis FROM copied_ingredient_nutrients;

CREATE TABLE migration_0016_dish_quantity_correction_ingredients AS
SELECT sync_write_receipt_id, ingredient_id, quantity FROM dish_quantity_correction_ingredients
UNION ALL
SELECT sync_write_receipt_id, copied_ingredient_id, quantity
FROM dish_quantity_correction_copied_ingredients;

DROP TABLE dish_quantity_correction_copied_ingredients;
DROP TABLE copied_ingredient_nutrients;
DROP TABLE nutrition_label_copied_ingredients;
DROP TABLE food_composition_copied_ingredients;
DROP TABLE copied_ingredients;
DROP TABLE dish_quantity_correction_ingredients;
DROP TABLE ingredient_nutrients;
DROP TABLE nutrition_label_ingredients;
DROP TABLE food_composition_ingredients;
DROP TABLE ingredients;

CREATE TABLE ingredients (
  id TEXT PRIMARY KEY,
  dish_id TEXT NOT NULL REFERENCES dishes (id),
  name TEXT NOT NULL,
  quantity REAL NOT NULL,
  unit TEXT NOT NULL,
  edible_grams_per_unit REAL NOT NULL,
  position_in_dish INTEGER NOT NULL
);

CREATE INDEX ingredients_dish_id ON ingredients (dish_id, position_in_dish);

CREATE TABLE estimated_ingredients (
  ingredient_id TEXT PRIMARY KEY REFERENCES ingredients (id) ON DELETE CASCADE,
  dish_id TEXT NOT NULL,
  estimation_id TEXT NOT NULL,
  FOREIGN KEY (dish_id, estimation_id)
    REFERENCES dish_estimation_applications (dish_id, estimation_id) ON DELETE CASCADE
);

CREATE INDEX estimated_ingredients_application ON estimated_ingredients (dish_id, estimation_id);

CREATE TABLE copied_ingredients (
  ingredient_id TEXT PRIMARY KEY REFERENCES ingredients (id) ON DELETE CASCADE,
  dish_id TEXT NOT NULL REFERENCES dish_copies (dish_id) ON DELETE CASCADE,
  source_ingredient_id TEXT NOT NULL,
  quantity_source TEXT NOT NULL
);

CREATE INDEX copied_ingredients_dish_id ON copied_ingredients (dish_id);

CREATE TABLE food_composition_ingredients (
  ingredient_id TEXT PRIMARY KEY REFERENCES ingredients (id) ON DELETE CASCADE,
  food_number TEXT NOT NULL
);

CREATE TABLE nutrition_label_ingredients (
  ingredient_id TEXT PRIMARY KEY REFERENCES ingredients (id) ON DELETE CASCADE,
  label_basis_grams REAL NOT NULL
);

CREATE TABLE ingredient_nutrients (
  id TEXT PRIMARY KEY,
  ingredient_id TEXT NOT NULL REFERENCES ingredients (id) ON DELETE CASCADE,
  nutrient TEXT NOT NULL,
  amount_per_basis REAL NOT NULL
);

CREATE TABLE dish_quantity_correction_ingredients (
  sync_write_receipt_id TEXT NOT NULL
    REFERENCES dish_quantity_corrections (sync_write_receipt_id) ON DELETE CASCADE,
  ingredient_id TEXT NOT NULL REFERENCES ingredients (id) ON DELETE CASCADE,
  quantity REAL NOT NULL,
  PRIMARY KEY (sync_write_receipt_id, ingredient_id)
);

CREATE INDEX dish_quantity_correction_ingredients_ingredient_id
  ON dish_quantity_correction_ingredients (ingredient_id);

INSERT INTO ingredients (id, dish_id, name, quantity, unit, edible_grams_per_unit, position_in_dish)
SELECT id, dish_id, name, quantity, unit, edible_grams_per_unit, position_in_dish
FROM migration_0016_ingredients;

INSERT INTO estimated_ingredients (ingredient_id, dish_id, estimation_id)
SELECT ingredient_id, dish_id, estimation_id FROM migration_0016_estimated_ingredients;

INSERT INTO copied_ingredients (ingredient_id, dish_id, source_ingredient_id, quantity_source)
SELECT ingredient_id, dish_id, source_ingredient_id, quantity_source
FROM migration_0016_copied_ingredients;

INSERT INTO food_composition_ingredients (ingredient_id, food_number)
SELECT ingredient_id, food_number FROM migration_0016_food_composition_ingredients;

INSERT INTO nutrition_label_ingredients (ingredient_id, label_basis_grams)
SELECT ingredient_id, label_basis_grams FROM migration_0016_nutrition_label_ingredients;

INSERT INTO ingredient_nutrients (id, ingredient_id, nutrient, amount_per_basis)
SELECT id, ingredient_id, nutrient, amount_per_basis FROM migration_0016_ingredient_nutrients
ORDER BY id;

CREATE UNIQUE INDEX ingredient_nutrients_nutrient ON ingredient_nutrients (ingredient_id, nutrient);

INSERT INTO dish_quantity_correction_ingredients (sync_write_receipt_id, ingredient_id, quantity)
SELECT sync_write_receipt_id, ingredient_id, quantity
FROM migration_0016_dish_quantity_correction_ingredients;

DROP TABLE migration_0016_ingredients;
DROP TABLE migration_0016_estimated_ingredients;
DROP TABLE migration_0016_copied_ingredients;
DROP TABLE migration_0016_food_composition_ingredients;
DROP TABLE migration_0016_nutrition_label_ingredients;
DROP TABLE migration_0016_ingredient_nutrients;
DROP TABLE migration_0016_dish_quantity_correction_ingredients;
