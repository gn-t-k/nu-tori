import { AppChevron } from "./app-chevron";
import { AppPfc } from "./app-pfc";
import { appText } from "./app-text";
import { exampleGuideChange } from "./example-guide-change";

export const AppGuideChange = () => {
  const { previousGuideKcal, guideKcal, guidePfcG, previousExpenditureKcal, expenditureKcal } =
    exampleGuideChange;
  return (
    <div class="app-guide">
      <b>1日の目安が変わりました</b>
      <p class="app-guide-kcal">
        <b>{appText.kcal(guideKcal)}</b>
        <span class="app-secondary">−{appText.kcal(previousGuideKcal - guideKcal)}</span>
      </p>
      <AppPfc
        protein={appText.grams(guidePfcG.protein)}
        fat={appText.grams(guidePfcG.fat)}
        carbohydrate={appText.grams(guidePfcG.carbohydrate)}
      />
      <p class="app-secondary">
        推定消費カロリーが {appText.number(previousExpenditureKcal)} から{" "}
        {appText.kcal(expenditureKcal)} に下がったので、1日の目安も合わせて変えました。
      </p>
      <p class="app-guide-open">
        目標
        <AppChevron />
      </p>
    </div>
  );
};
