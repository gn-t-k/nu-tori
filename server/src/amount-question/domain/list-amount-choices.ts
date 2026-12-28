import { type AmountChoice, staplePortions } from "./staple-portions";
import type { StapleServing } from "./staple-serving";

export const listAmountChoices = ({ portion, servingCount }: StapleServing): AmountChoice[] =>
  staplePortions[portion].choicesPerServing.map(({ label, grams }) => ({
    label,
    grams: grams * servingCount,
  }));
