import { AppPfc } from "./app-pfc";
import { appText } from "./app-text";
import { breakAtPhrases } from "../../break-at-phrases";
import { exampleGuideChange } from "./example-guide-change";

export const AppGuideChange = () => {
  const { previousGuideKcal, guideKcal, guidePfcG, previousExpenditureKcal, expenditureKcal } =
    exampleGuideChange;
  return (
    <div class="app app-card">
      <b>1日の目安が変わりました</b>
      <p class="app-guide-kcal">
        <span>{appText.kcal(guideKcal)}</span>
        <span class="app-secondary">−{appText.kcal(previousGuideKcal - guideKcal)}</span>
      </p>
      <AppPfc
        protein={appText.grams(guidePfcG.protein)}
        fat={appText.grams(guidePfcG.fat)}
        carbohydrate={appText.grams(guidePfcG.carbohydrate)}
      />
      <p class="app-secondary">
        {breakAtPhrases(
          `推定消費カロリーが| ${appText.number(previousExpenditureKcal)} から| ${appText.number(expenditureKcal)}\u00a0kcal\u00a0に|下がったので、|1日の|目安も|合わせて|変えました。`,
        )}
      </p>
    </div>
  );
};
