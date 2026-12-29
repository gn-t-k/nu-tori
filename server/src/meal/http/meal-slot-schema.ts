import { z } from "@hono/zod-openapi";
import type { MainMealSlot } from "../domain/meal-slot";

export const mealSlotSchema = z.enum(["breakfast", "lunch", "dinner"]);

export const toWireMealSlot = (slot: MainMealSlot): z.infer<typeof mealSlotSchema> =>
  wireMealSlots[slot];

const wireMealSlots = {
  朝: "breakfast",
  昼: "lunch",
  夜: "dinner",
} as const satisfies Record<MainMealSlot, string>;
