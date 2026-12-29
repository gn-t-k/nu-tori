import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { generateRecordId, type RecordId } from "../../../domain/record-id";
import { getAccountDurableObject } from "../../../durable-object/get-account-durable-object";

export const recordMealEnergies = (
  accountId: string,
  calendarDays: readonly string[],
  kcal: number | undefined,
  localTime = "12:00",
): Promise<RecordId[]> =>
  runInDurableObject(getAccountDurableObject(env, accountId), (_, state) => {
    const { sql } = state.storage;
    return calendarDays.map((calendarDay) => {
      const mealId = generateRecordId();
      const [dishId, scheduleId, estimationId, ingredientId, nutrientId] = Array.from(
        { length: 5 },
        () => generateRecordId(),
      );
      const eatenAt = Date.parse(`${calendarDay}T${localTime}:00+09:00`);
      sql.exec(
        "INSERT INTO meals (id, eaten_at, eaten_at_utc_offset_seconds, sent_at, sent_time_zone, entry_method) VALUES (?, ?, 32400, ?, 'Asia/Tokyo', 'captured')",
        mealId,
        eatenAt,
        eatenAt,
      );
      sql.exec(
        "INSERT INTO dishes (id, meal_id, name, position_in_meal) VALUES (?, ?, '定食', 0)",
        dishId,
        mealId,
      );
      sql.exec(
        "INSERT INTO estimation_schedules (id, due_at, counted_on) VALUES (?, ?, ?)",
        scheduleId,
        eatenAt,
        calendarDay,
      );
      sql.exec(
        "INSERT INTO meal_estimation_schedules (estimation_schedule_id, meal_id) VALUES (?, ?)",
        scheduleId,
        mealId,
      );
      sql.exec(
        "INSERT INTO estimations (id, estimation_schedule_id, started_at) VALUES (?, ?, ?)",
        estimationId,
        scheduleId,
        eatenAt,
      );
      sql.exec(
        "INSERT INTO estimation_completions (estimation_id, completed_at, result) VALUES (?, ?, 'estimated')",
        estimationId,
        eatenAt,
      );
      sql.exec(
        "INSERT INTO dish_estimation_applications (dish_id, estimation_id) VALUES (?, ?)",
        dishId,
        estimationId,
      );
      sql.exec(
        "INSERT INTO ingredients (id, dish_id, name, quantity, unit, edible_grams_per_unit, position_in_dish) VALUES (?, ?, 'ご飯', 100, 'g', 1, 0)",
        ingredientId,
        dishId,
      );
      sql.exec(
        "INSERT INTO estimated_ingredients (ingredient_id, dish_id, estimation_id) VALUES (?, ?, ?)",
        ingredientId,
        dishId,
        estimationId,
      );
      sql.exec(
        "INSERT INTO nutrition_label_ingredients (ingredient_id, label_basis_grams) VALUES (?, 100)",
        ingredientId,
      );
      if (kcal !== undefined) {
        sql.exec(
          "INSERT INTO ingredient_nutrients (id, ingredient_id, nutrient, amount_per_basis) VALUES (?, ?, 'energy_kcal', ?)",
          nutrientId,
          ingredientId,
          kcal,
        );
      }
      return mealId;
    });
  });
