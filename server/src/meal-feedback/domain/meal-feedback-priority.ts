export type MealFeedbackPriority =
  | { type: "little_energy_left"; remainingKcal: number; usualDinnerKcal: number }
  | { type: "energy_over_guide"; overKcal: number }
  | { type: "fat_near_guide"; fat: number; guideFat: number }
  | { type: "protein_short_for_days"; guideProtein: number }
  | { type: "protein_rich_meal"; guideTenths: number };
