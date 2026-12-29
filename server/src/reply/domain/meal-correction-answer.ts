export type MealCorrectionAnswer = { number: number; name: string } & MealCorrectionChange;

export type MealCorrectionChange =
  | { change: "multiply"; numerator: number; denominator: number }
  | { change: "set"; quantity: number; unit: string }
  | { change: "rename"; toName: string }
  | { change: "remove" };
