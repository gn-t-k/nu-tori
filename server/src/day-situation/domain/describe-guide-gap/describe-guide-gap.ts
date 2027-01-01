import { match } from "ts-pattern";
import { judgeAgainstGuide } from "../judge-against-guide";
import { mainNutrients } from "../main-nutrients";
import type { MainNutrition } from "../main-nutrition";

export const describeGuideGap = ({
  eaten,
  guide,
}: {
  eaten: MainNutrition;
  guide: MainNutrition;
}): string => {
  const standings = judgeAgainstGuide({ eaten, guide });
  return mainNutrients
    .map(({ key, label, unit }) =>
      match(standings[key])
        .with("below", () => `${label}はあと ${guide[key] - eaten[key]} ${unit}`)
        .with("met", () => `${label}は${metTexts[key](eaten[key])}`)
        .with("over", () => `${label}は ${eaten[key] - guide[key]} ${unit} 超えている`)
        .exhaustive(),
    )
    .join("、");
};

const metTexts: Record<keyof MainNutrition, (amount: number) => string> = {
  energyKcal: () => "目安どおり",
  protein: () => "目安に届いた",
  fat: (amount) => ` ${amount} g 食べている`,
  carbohydrate: (amount) => ` ${amount} g 食べている`,
};
