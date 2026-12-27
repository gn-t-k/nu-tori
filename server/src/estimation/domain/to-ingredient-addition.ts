import type { IngredientAddition } from "./ingredient-addition";

export const toIngredientAddition = ({
  name,
  amount,
}: {
  name: string | null;
  amount: string | null;
}): IngredientAddition | undefined =>
  name === null ? undefined : { name, amount: amount ?? undefined };
