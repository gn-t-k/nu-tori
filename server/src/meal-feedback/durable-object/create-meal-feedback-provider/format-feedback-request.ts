import { match } from "ts-pattern";
import type {
  MainNutrition,
  UpcomingAllowance,
  UpcomingMeals,
} from "../../../day-situation/domain";
import type { MealFeedbackPriority } from "../../domain/meal-feedback-priority";
import type { MealFeedbackRequest, PastMeal, TodayMeal } from "../../domain/meal-feedback-request";

export const formatFeedbackRequest = (request: MealFeedbackRequest): string => {
  const { meal, earlierMealsToday, unrecordedSlots, pastMeals, upcoming } = request;
  const { personalNotes, recentBodiesNewestFirst, priority } = request;
  const { energy, usualDishes = [] } = upcoming ?? {};
  return [
    formatSection(
      "この人について覚えていること",
      personalNotes.map(indentContinuation),
      "まだ無い",
    ),
    formatSection("これまでの食事（料理と主な材料）", formatPastDays(pastMeals), "まだ無い"),
    formatSection("今日の食事", [
      ...earlierMealsToday.map(formatTodayMeal),
      `${formatTodayMeal(meal)}  ←いま記録した食事`,
      ...unrecordedSlots.map((slot) => `${slot}は記録が無い（食べていないとは限らない）`),
    ]),
    formatDayTotal(request),
    `このあとの食事: ${formatUpcomingSlots(upcoming?.slots)}`,
    ...(energy === undefined
      ? []
      : [`このあとの食事に使える量: ${allowanceTexts[energy.allowance]}`]),
    formatSection(
      "これまでに出したひとこと（新しい順。同じ話をしない）",
      recentBodiesNewestFirst,
      "まだ無い",
    ),
    ...(priority === undefined
      ? []
      : [formatSection("先に伝えること", [describePriority(priority)])]),
    ...(usualDishes.length === 0
      ? []
      : [
          formatSection(
            hasKnownRemaining(request)
              ? "いつもの料理（このあとの1食に収まるもの。よく食べる順）"
              : "いつもの料理（よく食べる順）",
            usualDishes.map(
              ({ name, nutrition: { energyKcal, protein, fat } }) =>
                `${name}（${energyKcal} kcal、たんぱく質${protein} g、脂質${fat} g）`,
            ),
          ),
        ]),
  ].join("\n\n");
};

const formatSection = (title: string, lines: readonly string[], emptyLine?: string): string =>
  [
    `${title}:`,
    ...(lines.length === 0 && emptyLine !== undefined ? [emptyLine] : lines).map(
      (line) => `- ${line}`,
    ),
  ].join("\n");

const indentContinuation = (note: string): string => note.replaceAll(/\r?\n/g, "\n  ");

const formatPastDays = (pastMeals: readonly PastMeal[]): string[] =>
  [...Map.groupBy(pastMeals, ({ daysAgo }) => daysAgo)].map(
    ([daysAgo, meals]) =>
      `${formatDaysAgo(daysAgo)}: ${meals
        .map(({ slot, dishes }) => `${slot} ${formatDishes(dishes, formatPastDish)}`)
        .join(" / ")}`,
  );

const formatDaysAgo = (daysAgo: number): string =>
  ["今日", "昨日", "おととい"][daysAgo] ?? `${daysAgo}日前`;

const formatDishes = <Dish>(
  dishes: readonly Dish[] | undefined,
  formatDish: (dish: Dish) => string,
): string => dishes?.map(formatDish).join("、") ?? "何を食べたか分からない";

const formatPastDish = ({ name, mainIngredients }: NonNullable<PastMeal["dishes"]>[number]) =>
  mainIngredients.length === 0 ? name : `${name}（${mainIngredients.join("、")}）`;

const formatTodayMeal = ({ slot, dishes }: TodayMeal): string =>
  `${slot} ${formatDishes(dishes, ({ name, nutrition, mainIngredients }) => {
    const details = [
      nutrition === undefined ? "栄養は分からない" : formatNutrition(nutrition),
      ...(mainIngredients.length === 0 ? [] : [`材料: ${mainIngredients.join("、")}`]),
    ];
    return `${name}（${details.join("。")}）`;
  })}`;

const formatNutrition = ({ energyKcal, protein, fat, carbohydrate }: MainNutrition): string =>
  `${energyKcal} kcal、たんぱく質${protein} g、脂質${fat} g、炭水化物${carbohydrate} g`;

const formatDayTotal = ({ dayTotal, guide, unrecordedSlots }: MealFeedbackRequest): string =>
  formatSection(
    unrecordedSlots.length === 0
      ? "今日の合計と目安"
      : "今日の合計と目安（合計は、記録した食事の分だけ）",
    [
      ...(dayTotal === undefined
        ? ["合計: 栄養の分からない食事があるので、出せない"]
        : nutrientLines.map(({ key, label, unit }) =>
            guide === undefined
              ? `${label}: ${dayTotal[key]} ${unit}`
              : `${label}: ${dayTotal[key]} ${unit} / 目安 ${guide[key]} ${unit}（${formatRemaining(guide[key] - dayTotal[key], unit)}）`,
          )),
      ...(guide === undefined
        ? ["この人の1日の目安は、まだ無い"]
        : dayTotal === undefined
          ? [`1日の目安: ${formatNutrition(guide)}`]
          : []),
    ],
  );

const nutrientLines = [
  { key: "energyKcal", label: "カロリー", unit: "kcal" },
  { key: "protein", label: "たんぱく質", unit: "g" },
  { key: "fat", label: "脂質", unit: "g" },
  { key: "carbohydrate", label: "炭水化物", unit: "g" },
] as const;

const formatRemaining = (remaining: number, unit: string): string =>
  remaining < 0 ? `${-remaining} ${unit} 超えた` : `あと ${remaining} ${unit}`;

const hasKnownRemaining = ({ dayTotal, guide }: MealFeedbackRequest): boolean =>
  dayTotal !== undefined && guide !== undefined;

const formatUpcomingSlots = (upcomingSlots: UpcomingMeals["slots"] | undefined): string => {
  if (upcomingSlots === undefined) {
    return "分からない（食べてから時間がたって記録したので、もう済ませているかもしれない）";
  }
  return upcomingSlots.length === 0 ? "今日はもう無い" : upcomingSlots.join("と");
};

const allowanceTexts: Record<UpcomingAllowance, string> = {
  less_than_usual: "ふだんより少ない。軽めにするとちょうどよい",
  as_usual: "ふだんどおりの量でちょうどよい。ゆとりは無い",
  amply_enough: "ふだんどおりの量に、ゆとりをもって足りる。ふだんより多く食べることはすすめない",
  unknown: "記録の無い食事があるので、分からない",
};

const describePriority = (priority: MealFeedbackPriority): string =>
  match(priority)
    .with({ type: "little_energy_left" }, ({ remainingKcal, usualDinnerKcal }) =>
      remainingKcal > 0
        ? `今日のカロリーで夜に使えるのは ${remainingKcal} kcal で、ふつうの夜の1食（約${usualDinnerKcal} kcal）より少ない。夜は軽めがよい`
        : `今日のカロリーは、昼までで目安を使い切った。超えた分は ${-remainingKcal} kcal。夜は抜かずに、軽めがよい`,
    )
    .with(
      { type: "energy_over_guide" },
      ({ overKcal }) =>
        `今日のカロリーは目安を ${overKcal} kcal 超えた。1日だけなら、明日から数日で少しずつ戻せば足りる`,
    )
    .with(
      { type: "fat_near_guide" },
      ({ fat, guideFat }) =>
        `今日の脂質は、昼までで ${fat} g。1日の目安の ${guideFat} g ${fat > guideFat ? "を超えた" : "に近い"}。夜は脂質の少ない食事がよい`,
    )
    .with(
      { type: "protein_short_for_days" },
      ({ guideProtein }) =>
        `記録がそろった直近3日とも、たんぱく質が1日の目安（${guideProtein} g）の8割に届いていない。今日の昼と夜で増やすとよい`,
    )
    .with({ type: "protein_rich_meal" }, ({ guideTenths }) =>
      guideTenths < 10
        ? `この1食で、たんぱく質が1日の目安の約${guideTenths}割とれた`
        : "この1食で、たんぱく質が1日の目安に届いた",
    )
    .exhaustive();
