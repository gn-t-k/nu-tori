import { AppIngredientList } from "./app-ingredient-list";
import { AppMealCard } from "./app-meal-card";
import { AppTextMeal } from "./app-text-meal";
import type { MealSummary, PhotoMealSummary } from "./meal-summary";
import { AppGuideChange } from "./app-guide-change";
import { breakAtPhrases } from "./break-at-phrases";
import type { ExamplePhotoMeal } from "./example-photo-meals";

export const RecordFlow = ({
  photoMeal,
  labelMeal,
  textMeal,
}: {
  photoMeal: ExamplePhotoMeal;
  labelMeal: PhotoMealSummary;
  textMeal: { text: string; meal: MealSummary; eatenTime: string };
}) => {
  return (
    <ol class="lp-flow">
      <li>
        <h2>{breakAtPhrases("撮るか|ひとこと|書く")}</h2>
        <div class="lp-flow-inputs">
          <FlowRibbons d="M0 {y} C 14 {y}, 16 {a}, 32 {a} S 52 {b}, 68 {b} S 88 {z}, 100 {z}" />
          <AppMealCard entry={{ kind: "photo", meal: photoMeal }} />
          <AppMealCard entry={{ kind: "photo", meal: labelMeal }} />
          <AppTextMeal {...textMeal} />
        </div>
      </li>
      <li>
        <h2>{breakAtPhrases("アプリが|調べる")}</h2>
        <div class="lp-flow-research">
          <b>AI が材料と量を見積もる</b>
          <div class="lp-flow-ingredients">
            <AppIngredientList ingredients={photoMeal.ingredients.slice(0, 3)} />
          </div>
          <ul class="lp-flow-sources">
            {sources.map(({ icon, name, role }) => (
              <li>
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <path d={icon} />
                </svg>
                <b>{name}</b>
                <span>{role}</span>
              </li>
            ))}
          </ul>
        </div>
      </li>
      <li>
        <h2>{breakAtPhrases("目安が|合っていく")}</h2>
        <AppGuideChange />
      </li>
    </ol>
  );
};

const sources = [
  {
    icon: "M18 12h52a10 10 0 0 1 10 10v66H28a10 10 0 0 1-10-10zM32 32h34M32 48h34M32 64h20",
    name: "日本食品標準成分表",
    role: "材料ごとに栄養を引く",
  },
  {
    icon: "M24 10h52a8 8 0 0 1 8 8v64a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8V18a8 8 0 0 1 8-8zM28 28h44M28 44h20M62 44h10M28 58h20M62 58h10M28 72h20M62 72h10",
    name: "栄養成分表示",
    role: "パッケージの数字を読む",
  },
  {
    icon: "M28 12h44a16 16 0 0 1 16 16v44a16 16 0 0 1-16 16H28a16 16 0 0 1-16-16V28a16 16 0 0 1 16-16zM30 42a26 26 0 0 1 40 0l-10 10H40zM50 50l6-14",
    name: "毎週の体重",
    role: "食べていい量を見直す",
  },
];

const FlowRibbons = ({ d }: { d: string }) => (
  <svg class="lp-flow-ribbons" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    {ribbons.map(({ nutrient, y, a, b, z }) => (
      <path
        class={`lp-flow-${nutrient}`}
        d={d
          .replaceAll("{y}", String(y))
          .replaceAll("{a}", String(a))
          .replaceAll("{b}", String(b))
          .replaceAll("{z}", String(z))}
      />
    ))}
  </svg>
);

const ribbons = [
  { nutrient: "protein", y: 30, a: 82, b: 14, z: 22 },
  { nutrient: "fat", y: 60, a: 26, b: 56, z: 26 },
  { nutrient: "carbohydrate", y: 14, a: 56, b: 82, z: 30 },
];
