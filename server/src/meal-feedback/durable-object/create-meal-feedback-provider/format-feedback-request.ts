import {
  judgeAgainstGuide,
  mainNutrients,
  type MainNutrition,
  type RecentDay,
} from "../../../day-situation/domain";
import { formatDate } from "../../../reply/domain/format-date-time";
import type { GoalDirection } from "../../../goal/domain/goal-direction";
import type {
  EnergyOverGuide,
  MealFeedbackRequest,
  TodayMeal,
} from "../../domain/meal-feedback-request";

export const formatFeedbackRequest = (request: MealFeedbackRequest): string => {
  const { personalNotes, recentDaysNewestFirst, guide, energyOverGuide, meal } = request;
  return [
    formatSection(
      "この人について覚えていること",
      personalNotes.map(indentContinuation),
      "まだ無い",
    ),
    formatGoal(request),
    formatSection("直近7日（新しい順）", recentDaysNewestFirst.map(formatRecentDay), "まだ無い"),
    ...(energyOverGuide === undefined ? [] : [formatEnergyOverGuide(energyOverGuide)]),
    formatToday(request),
    `いま記録した食事の量: ${formatAmounts(meal.total, guide)}`,
    formatUpcoming(request),
    formatSection(
      "これまでに送ったひとこと（新しい順）",
      request.previousFeedbacksNewestFirst.map(
        ({ daysAgo, body }) => `${formatDaysAgo(daysAgo)}: ${body}`,
      ),
      "まだ無い",
    ),
    ...formatUsualDishes(request),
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

const formatGoal = ({
  goalDirection,
  restResumesOn,
  guide,
}: Pick<MealFeedbackRequest, "goalDirection" | "restResumesOn" | "guide">): string =>
  [
    `目標: ${goalDirection === undefined ? "まだ無い" : goalTexts[goalDirection]}`,
    ...(restResumesOn === undefined
      ? []
      : [
          `いまは目標を休み中: ${formatDate(restResumesOn)}に戻る。それまでの1日の目安は、体重を保つ量`,
        ]),
    `1日の目安: ${guide === undefined ? "まだ無い" : formatNutrition(guide)}`,
  ].join("\n");

const goalTexts: Record<GoalDirection, string> = {
  lose: "体重を減らす",
  gain: "体重を増やす",
  maintain: "体重を保つ",
};

const formatRecentDay = ({ daysAgo, meals, unrecordedSlots, total, guide }: RecentDay): string => {
  const amounts = formatDayTotal(total, guide);
  const mealTexts = meals.map(
    ({ slot, dishes }) =>
      `${slot} ${formatDishes(dishes, ({ name, nutrition }) =>
        nutrition === undefined ? name : `${name} ${nutrition.energyKcal} kcal`,
      )}`,
  );
  return `${formatDaysAgo(daysAgo)}: ${[
    ...(unrecordedSlots.length === 0
      ? []
      : [`${unrecordedSlots.join("と")}の記録が無く、1日の量は分からない`]),
    unrecordedSlots.length === 0 || total === undefined ? amounts : `記録した分だけで ${amounts}`,
    mealTexts.join(" / "),
  ].join("。")}`;
};

const formatDaysAgo = (daysAgo: number): string =>
  ["今日", "昨日", "おととい"][daysAgo] ?? `${daysAgo}日前`;

const formatEnergyOverGuide = (energyOverGuide: EnergyOverGuide): string =>
  `カロリーが目安をはっきり超えた日: 今日を入れて直近7日で ${energyOverGuide.dayCount} 日。${describeContinuation(energyOverGuide)}`;

const describeContinuation = ({
  isOverToday,
  dayCount,
  consecutiveDayCount,
}: EnergyOverGuide): string => {
  if (!isOverToday) {
    return `${consecutiveDayCount >= 2 ? `昨日まで ${consecutiveDayCount} 日続けて。` : ""}今日は、ここまでは超えていない`;
  }
  if (consecutiveDayCount >= 2) {
    return `今日で ${consecutiveDayCount} 日続けて`;
  }
  return dayCount === 1 ? "今日だけ" : "続いてはいない";
};

const formatToday = ({
  dayTotal,
  guide,
  earlierMealsToday,
  meal,
  unrecordedSlots,
}: MealFeedbackRequest): string =>
  [
    `今日のここまで: ${formatDayTotal(dayTotal, guide)}`,
    ...earlierMealsToday.map((earlierMeal) => `- ${formatTodayMeal(earlierMeal)}`),
    `- ${formatTodayMeal(meal)}  ←いま記録した食事`,
    ...(unrecordedSlots.length === 0
      ? []
      : [`- ${unrecordedSlots.join("と")}は記録が無い（食べていないとは限らない）`]),
  ].join("\n");

const formatTodayMeal = ({ slot, dishes }: TodayMeal): string =>
  `${slot} ${formatDishes(dishes, ({ name, nutrition, mainIngredients }) => {
    const details = [
      nutrition === undefined ? "栄養は分からない" : formatNutrition(nutrition),
      ...(mainIngredients.length === 0 ? [] : [`材料: ${mainIngredients.join("、")}`]),
    ];
    return `${name}（${details.join("。")}）`;
  })}`;

const formatDishes = <Dish>(
  dishes: readonly Dish[] | undefined,
  formatDish: (dish: Dish) => string,
): string => dishes?.map(formatDish).join("、") ?? "何を食べたか分からない";

const formatNutrition = (nutrition: MainNutrition): string =>
  mainNutrients.map(({ key, label, unit }) => `${label} ${nutrition[key]} ${unit}`).join("、");

const formatDayTotal = (
  total: MainNutrition | undefined,
  guide: MainNutrition | undefined,
): string => {
  if (total === undefined || guide === undefined) {
    return formatAmounts(total, guide);
  }
  const standings = judgeAgainstGuide({ eaten: total, guide });
  return mainNutrients
    .map(({ key, label, unit }) =>
      standings[key] === "met"
        ? `${label} ${metTexts[key] ?? `${total[key]} ${unit}`}`
        : `${label} ${formatShareOfGuide(total[key], guide[key])}`,
    )
    .join("、");
};

const metTexts: Partial<Record<keyof MainNutrition, string>> = {
  energyKcal: "目安どおり",
  protein: "目安に届いた",
};

const formatAmounts = (
  nutrition: MainNutrition | undefined,
  guide: MainNutrition | undefined,
): string => {
  if (nutrition === undefined) {
    return "栄養の分からない料理があるので、合計は出せない";
  }
  return guide === undefined
    ? formatNutrition(nutrition)
    : mainNutrients
        .map(({ key, label }) => `${label} ${formatShareOfGuide(nutrition[key], guide[key])}`)
        .join("、");
};

const formatShareOfGuide = (amount: number, guideAmount: number): string =>
  `目安の ${formatPercent(amount, guideAmount)}`;

const formatPercent = (amount: number, whole: number): string =>
  `${Math.round((amount / whole) * 100)}%`;

const formatUpcoming = ({
  upcoming,
  dayTotal,
  guide,
  unrecordedSlots,
}: MealFeedbackRequest): string => {
  if (upcoming === undefined) {
    return "このあとの食事: 分からない（食べてから時間がたって記録したので、もう済ませているかもしれない）";
  }
  const { slots, energy } = upcoming;
  if (slots.length === 0) {
    return "このあとの食事: 今日はもう無い";
  }
  if (energy === undefined || dayTotal === undefined || guide === undefined) {
    return `このあとの食事: ${slots.join("と")}`;
  }
  const remainingKcal = guide.energyKcal - dayTotal.energyKcal;
  return [
    `このあとの食事: ${slots.join("と")}`,
    `ふだんは合わせて約 ${energy.usualKcal} kcal 食べている`,
    remainingKcal > 0
      ? `目安までの残りは ${remainingKcal} kcal で、ふだんの量の ${formatPercent(remainingKcal, energy.usualKcal)}${
          unrecordedSlots.length === 0 ? "" : "。記録の無い食事の分は、引けていない"
        }`
      : "目安までの残りは、もう無い",
  ].join("。");
};

const formatUsualDishes = ({ upcoming, dayTotal, guide }: MealFeedbackRequest): string[] => {
  if (upcoming === undefined || upcoming.usualDishes.length === 0) {
    return [];
  }
  const title =
    dayTotal !== undefined && guide !== undefined
      ? "いつもの料理（このあとの1食に収まるもの。よく食べる順）"
      : "いつもの料理（よく食べる順）";
  return [
    formatSection(
      title,
      upcoming.usualDishes.map(
        ({ name, nutrition: { energyKcal, protein, fat } }) =>
          `${name}（${energyKcal} kcal、たんぱく質 ${protein} g、脂質 ${fat} g）`,
      ),
    ),
  ];
};
