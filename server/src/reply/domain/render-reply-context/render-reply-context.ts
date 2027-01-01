import { match } from "ts-pattern";
import nutrientUnits from "../../../../../shared/nutrients.json";
import { addDays } from "../../../domain/add-days";
import type { UpcomingAllowance } from "../../../day-situation/domain";
import type { Pace } from "../../../goal/domain/compute-pace";
import type { CorrectableMeal, CorrectableQuantity, MealRemoval } from "../correctable-meal";
import { formatDishNames } from "../format-dish-names";
import { formatAmount, formatNumber, formatNutrients } from "../format-nutrients";
import { formatDate, formatDateTime, formatTime } from "../format-date-time";
import { replyContextSpan } from "../build-reply-context";
import type {
  ReplyContext,
  ReplyContextDaySituation,
  ReplyContextEditedItem,
  ReplyContextGoal,
  ReplyContextNutrients,
  ReplyContextStructuredValues,
  ReplyContextUserEditedMeal,
  ReplyContextWeeklyReview,
  ReplyContextWindowEntry,
  SupplementaryNutrientName,
} from "../reply-context";
import { dishScreenSupplementaryNutrientNames } from "../dish-screen-supplementary-nutrient-names";
import { supplementaryNutrientFormats } from "../supplementary-nutrient-formats";
import { maintenanceBandKg } from "../../../goal/domain/maintenance-band-kg";
import { paceWindowDays } from "../../../goal/domain/pace-window-days";
import { maximumWeeklyChangeKcal } from "../../../daily-guide/domain/maximum-weekly-change-kcal";

// 提供元に渡す文脈の文の塊。変わらない指示のあとに、この並びのまま置く（前の塊ほど変わらないので、キャッシュが効く）
export type ReplyContextBlock = {
  kind: "window" | "structured_values" | "new_utterance";
  text: string;
};

export const renderReplyContext = (context: ReplyContext): readonly ReplyContextBlock[] => [
  ...renderWindow(context.window).map((text) => ({ kind: "window" as const, text })),
  { kind: "structured_values", text: renderStructuredValues(context.structuredValues) },
  {
    kind: "new_utterance",
    text: `${formatDateTime(context.newUtterance.at)} ユーザー: ${renderUtterance(context.newUtterance, "")}`,
  },
];

// 提供元のキャッシュは塊の切れ目でしか当たらないので、1件を1つの塊にする
const renderWindow = (window: readonly ReplyContextWindowEntry[]): readonly string[] =>
  [
    "# 直近の会話と記録",
    ...(window.length === 0
      ? [`（直近 ${replyContextSpan.windowHours} 時間の会話はありません）`]
      : window.map((entry) =>
          match(entry)
            .with(
              { type: "user_utterance" },
              ({ at, ...utterance }) =>
                `${formatDateTime(at)} ユーザー: ${renderUtterance(utterance, "写っていたものを尋ねられたら、写真が終わりに付いていなければ、view_photos で見てから答える。")}`,
            )
            .with(
              { type: "ai_utterance" },
              ({ at, body }) => `${formatDateTime(at)} あなた: ${body}`,
            )
            .with(
              { type: "meal_recorded" },
              ({ at, mealId, dishNames }) =>
                `${formatDateTime(at)} 食事を記録（${formatDishNames(dishNames)}。食事 ID: ${mealId}）`,
            )
            .with(
              { type: "meal_feedback" },
              ({ at, mealId, body }) =>
                `${formatDateTime(at)} あなた（記録した食事へのひとこと。食事 ID: ${mealId}）: ${body}`,
            )
            .with(
              { type: "weight_recorded" },
              ({ at, weightKg }) =>
                `${formatDateTime(at)} 体重を記録（${formatNumber(weightKg, 1)} kg）`,
            )
            .exhaustive(),
        )),
  ].map((line, index) => (index === 0 ? line : `\n${line}`));

const renderUtterance = (
  { body, photoIds }: Pick<ReplyContext["newUtterance"], "body" | "photoIds">,
  howToView: string,
): string =>
  photoIds.length === 0
    ? body
    : `${body}（${body === "" ? "文は無く、写真だけ。" : ""}${howToView}写真 ID: ${photoIds.join("、")}）`;

const renderStructuredValues = (values: ReplyContextStructuredValues): string =>
  [
    "# 記録の値",
    `送った日時: ${values.sentAt.at.slice(0, "YYYY".length)}/${formatDateTime(values.sentAt.at)}`,
    "",
    "## 今日の食事",
    ...(values.todayMeals.length === 0
      ? ["なし"]
      : values.todayMeals.flatMap(({ mealId, eatenAt, estimation, dishes }) => [
          `- ${formatTime(eatenAt)}（食事 ID: ${mealId}）${match(estimation)
            .with("awaiting", () => " 料理と栄養を推定しているところ")
            .with("failed", () => " 料理と栄養を推定できなかった")
            .with("settled", () => "")
            .exhaustive()}`,
          ...dishes.map(
            ({ name, quantity, nutrients }) =>
              `  - ${name}${quantity === undefined ? "" : `（${formatNumber(quantity.value, 1)} ${quantity.unit}）`}: ${formatNutrients(nutrients)}。${formatSupplementaryNutrients(nutrients)}`,
          ),
        ])),
    ...(values.todayNutrients === undefined
      ? []
      : [
          `今日の合計: ${formatNutrients(values.todayNutrients)}。${formatSupplementaryNutrients(values.todayNutrients)}`,
        ]),
    "",
    ...renderDaySituation(values.daySituation),
    "",
    `## 昨日（${addDays(values.sentAt.at.slice(0, "YYYY-MM-DD".length), -1)}）の食事`,
    ...(values.yesterdayMeals.length === 0
      ? ["なし"]
      : values.yesterdayMeals.map(
          ({ mealId, eatenAt, dishNames }) =>
            `- ${formatTime(eatenAt)} ${formatDishNames(dishNames)}（食事 ID: ${mealId}）`,
        )),
    ...(values.unrepeatableMeals.length === 0
      ? []
      : [
          "",
          "## 同じものを記録できない料理（推定しているところか、推定できなかった）",
          ...values.unrepeatableMeals.map(
            ({ eatenAt, dishNames }) =>
              `- ${formatDateTime(eatenAt)} ${formatDishNames(dishNames)}`,
          ),
        ]),
    "",
    `## 前の ${replyContextSpan.previousDayCount} 日の合計`,
    ...values.previousDays.map((day) =>
      day.recorded
        ? `- ${formatDate(day.calendarDay)}: ${formatNutrients(day.nutrients)}。${formatSupplementaryNutrients(day.nutrients)}`
        : `- ${formatDate(day.calendarDay)}: 記録なし`,
    ),
    "",
    "## 体重の傾向（週ごと）",
    ...values.weeklyWeightTrend.map(
      ({ firstDay, lastDay, trendKg }) =>
        `- ${formatDate(firstDay)}〜${formatDate(lastDay)}: ${trendKg === undefined ? "なし" : `${formatNumber(trendKg, 1)} kg`}`,
    ),
    "",
    `最後の体重記録: ${
      values.lastWeightRecord === undefined
        ? "なし"
        : `${formatDateTime(values.lastWeightRecord.at)} ${formatNumber(values.lastWeightRecord.weightKg, 1)} kg`
    }`,
    ...(values.goal === undefined ? [] : ["", ...renderGoal(values.goal)]),
    ...(values.personalNotes.length === 0
      ? []
      : ["", "## この人の事情や好み", ...values.personalNotes.map((note) => `- ${note}`)]),
    ...(values.correctableMeals === undefined
      ? []
      : [
          "",
          "## 直せる料理と材料",
          ...(values.correctableMeals.length === 0
            ? ["無し"]
            : values.correctableMeals.flatMap(renderCorrectableMeal)),
          ...(values.correctableMeals.some(({ dishes }) =>
            dishes.some(({ isShopPublished }) => isShopPublished),
          )
            ? howToCorrectShopPublishedDish
            : []),
          ...values.todayMeals
            .filter(({ estimation }) => estimation === "awaiting")
            .map(
              ({ eatenAt }) =>
                `- 今日 ${formatTime(eatenAt)} の食事は、推定しているところなので、まだ直せない（終わってからもう一度伝えてもらう）`,
            ),
        ]),
    ...(values.userEditedMeals.length === 0
      ? []
      : [
          "",
          "## この人がアプリで自分で直した食事（上の値は、直したあとのもの）",
          ...values.userEditedMeals.map(renderUserEditedMeal),
        ]),
  ].join("\n");

const renderDaySituation = ({
  unrecordedSlots,
  dayTotal,
  guide,
  upcoming: { slots, energy },
}: ReplyContextDaySituation): string[] => [
  "## 今日の状況（食事の振り返りと、次の食事のアドバイスに使う）",
  ...unrecordedSlots.map((slot) => `${slot}は記録が無い（食べていないとは限らない）`),
  ...(guide === undefined ? [] : [`1日の目安との差: ${renderGuideGap(dayTotal, guide)}`]),
  slots.length === 0
    ? "次の食事: 明日の朝食（今日は夜の食事まで済んでいる）"
    : `次の食事: ${slots[0]}の食事（今日の残りは${slots.join("と")}）`,
  ...(energy === undefined
    ? []
    : [`このあとの食事に使える量: ${allowanceTexts[energy.allowance]}`]),
];

const renderGuideGap = (
  dayTotal: ReplyContextDaySituation["dayTotal"],
  guide: NonNullable<ReplyContextDaySituation["guide"]>,
): string =>
  dayTotal === undefined
    ? "栄養の分からない食事があるので、出せない"
    : [
        formatRemaining("カロリー", guide.energyKcal - dayTotal.energyKcal, "kcal"),
        formatRemaining("たんぱく質", guide.protein - dayTotal.protein, "g"),
        formatRemaining("脂質", guide.fat - dayTotal.fat, "g"),
        formatRemaining("炭水化物", guide.carbohydrate - dayTotal.carbohydrate, "g"),
      ].join("、");

const formatRemaining = (label: string, remaining: number, unit: string): string =>
  remaining < 0
    ? `${label}は ${-remaining} ${unit} 超えている`
    : `${label}はあと ${remaining} ${unit}`;

const allowanceTexts: Record<UpcomingAllowance, string> = {
  less_than_usual: "ふだんより少ない。軽めにするとちょうどよい。「ゆとり」「余裕」とは言わない",
  as_usual: "ふだんどおりの量でちょうどよい。「ゆとり」「余裕」とは言わない",
  amply_enough: "ふだんどおりの量に、ゆとりをもって足りる。ふだんより多く食べることはすすめない",
  unknown: "記録の無い食事があり、食べていれば残りが変わるので、言い切らない",
};

const renderCorrectableMeal = ({
  mealId,
  day,
  eatenAt,
  removal,
  dishes,
}: CorrectableMeal): string[] => [
  `- ${formatMealTime({ day, eatenAt })}（食事 ID: ${mealId}。${mealRemovalTexts[removal]}）`,
  ...dishes.flatMap(({ number, name, quantity, isShopPublished, ingredients }) => [
    `  - ${number}. ${name} ${formatCorrectableQuantity(quantity)}${isShopPublished ? "（お店の公表値）" : ""}${dishes.length === 1 && removal === "after_confirmation" ? "（この食事の料理はこれだけ。食べていなければ、まだ消さずに、食事の記録を消していいか尋ねる）" : ""}`,
    ...ingredients.map(
      (ingredient) =>
        `    - ${ingredient.number}. ${ingredient.name} ${formatCorrectableQuantity(ingredient.quantity)}`,
    ),
  ]),
];

const formatMealTime = ({ day, eatenAt }: Pick<CorrectableMeal, "day" | "eatenAt">): string =>
  `${match(day)
    .with("yesterday", () => "昨日")
    .with("today", () => "今日")
    .exhaustive()} ${formatTime(eatenAt)} の食事`;

const renderUserEditedMeal = ({
  mealId,
  lastEditedAt,
  editedItems,
  ...meal
}: ReplyContextUserEditedMeal): string =>
  `- ${formatMealTime(meal)}（食事 ID: ${mealId}）を、${formatDateTime(lastEditedAt)} に直した。直したところの今の値: ${editedItems.map((item) => formatEditedItem(item, meal.eatenAt)).join("、")}`;

const formatEditedItem = (item: ReplyContextEditedItem, eatenAt: string): string =>
  match(item)
    .with({ type: "eaten_at" }, () => `食べた時刻 ${formatTime(eatenAt)}`)
    .with({ type: "dish" }, ({ name, quantity }) =>
      quantity === undefined ? name : `${name} ${formatCorrectableQuantity(quantity)}`,
    )
    .with(
      { type: "ingredient" },
      ({ dishName, name, quantity }) =>
        `${dishName}の${name} ${formatCorrectableQuantity(quantity)}`,
    )
    .exhaustive();

const mealRemovalTexts: Record<MealRemoval, string> = {
  immediate: "食事ごと食べていなければ、確かめずに消す",
  after_confirmation: "食事ごと食べていなければ、まだ消さずに、消していいか尋ねる",
  confirmed: "消していいか確かめたので、「はい」なら食事ごと消す",
  on_meal_screen: "食事ごと食べていなければ、食事の画面で消してもらう",
};

// 店の値は大きさごとに別にあるので、大盛りを量に掛けず、名前を直して引き直させる。返事の指示に書くと、店の値の無い返事の文面まで変わる
const howToCorrectShopPublishedDish = [
  "- 「お店の公表値」と添えた料理の大きさの違い（「大盛だった」「Lサイズだった」など）は、量に掛けず、rename で名前の大きさだけを変える（「牛丼 並盛（店の名前）」は「牛丼 大盛（店の名前）」に。名前に大きさが無ければ、品の名前のあとに足す）。かっこの店の名前は残す。食べた割合（「半分残した」など）と数は、ほかの料理と同じく量を直す",
  "- その料理の大きさの違いと、食べた割合か数を一緒に伝えられたとき（「大盛で、半分残した」）は、ほかの料理と違い、同じ料理に rename と量の直しの両方を入れる。量をもう一度教えてほしいとは頼まない",
  "- その料理は重さが分からないので、g や ml で伝えられた量は直しに入れず、1食のどれくらいかを尋ねる",
];

const formatCorrectableQuantity = ({
  value,
  unit,
}: Pick<CorrectableQuantity, "value" | "unit">): string => `${formatNumber(value, 2)} ${unit}`;

const renderGoal = ({
  direction,
  deadlineOn,
  targetWeightKg,
  dailyGuide,
  expenditureKcal,
  latestWeeklyReview,
  pace,
}: ReplyContextGoal): string[] => [
  "## 目標",
  `${match(direction)
    .with("lose", () => "減量")
    .with("gain", () => "増量")
    .with("maintain", () => "維持")
    .exhaustive()}。${deadlineOn === undefined ? "" : `期限 ${deadlineOn.slice(0, 4)}/${formatDate(deadlineOn)}、`}目標体重 ${formatNumber(targetWeightKg, 1)} kg`,
  `今日の1日の目安: ${
    dailyGuide === undefined
      ? "なし"
      : formatNutrients({
          energyKcal: { type: "exactly", value: dailyGuide.energyKcal },
          proteinG: { type: "exactly", value: dailyGuide.proteinG },
          fatG: { type: "exactly", value: dailyGuide.fatG },
          carbohydrateG: { type: "exactly", value: dailyGuide.carbohydrateG },
        })
  }`,
  `推定消費カロリー: ${expenditureKcal === undefined ? "なし" : `${formatNumber(expenditureKcal, 0)} kcal`}`,
  `ペース: ${renderPace(pace)}`,
  ...(latestWeeklyReview === undefined ? [] : renderWeeklyReview(latestWeeklyReview)),
];

const renderPace = (pace: Pace | undefined): string =>
  pace === undefined
    ? "なし"
    : match(pace)
        .with({ status: "onTrack" }, () => "今の体重の傾向の動きのままなら、期限に目標体重へ届く")
        .with(
          { status: "behind" },
          ({ shortfallKg }) =>
            `今の体重の傾向の動きのままだと、期限に目標体重まで ${shortfallKg.toFixed(1)} kg 届かない`,
        )
        .with(
          { status: "inconclusive" },
          ({ weightRecordDayCount }) =>
            `言い切れない（直近 ${paceWindowDays} 日に体重を記録した日が ${weightRecordDayCount} 日しかない）`,
        )
        .with(
          { status: "pending" },
          () => `まだ出ない（目標を立てて ${paceWindowDays} 日たっていない）`,
        )
        .with({ status: "unavailable" }, () => "なし（期限の日か達成した日を迎えた）")
        .with(
          { status: "maintenance" },
          ({ isWithinBand }) =>
            `体重の傾向が目標体重の ±${maintenanceBandKg} kg ${isWithinBand ? "に収まっている" : "を外れている"}`,
        )
        .exhaustive();

const renderWeeklyReview = (review: ReplyContextWeeklyReview): string[] => {
  const heading = `直近の週の見直し: ${formatDate(review.effectiveOn)}から。`;
  return match(review)
    .with({ type: "deferred" }, ({ reason }) => [
      `${heading}見送った（${match(reason)
        .with("subscription_expired", () => "サブスクリプション切れ")
        .with("within_first_week", () => "使い始めて1週に満たない")
        .with("no_weight", () => "体重の記録が無い")
        .with("few_meal_records", () => "食事の記録が少ない")
        .exhaustive()}）。1日の目安と推定消費カロリーは前の週のまま`,
    ])
    .with(
      { type: "reviewed" },
      ({ dailyGuideChangeKcal, expenditureChangeKcal, mainReason, limitHits }) => [
        `${heading}前の週から1日の目安 ${formatKcalChange(dailyGuideChangeKcal)}、推定消費カロリー ${formatKcalChange(expenditureChangeKcal)}`,
        `  主な理由: ${match(mainReason)
          .with("expenditure_change", () => "推定消費カロリーの変化")
          .with("balance_change", () => "1日に減らす（足す）分の変化")
          .exhaustive()}`,
        `  当たった上限と下限: ${
          limitHits.length === 0
            ? "なし"
            : limitHits
                .map((limitHit) =>
                  match(limitHit)
                    .with(
                      "weekly_change",
                      () => `前の週からの変化の上限（±${maximumWeeklyChangeKcal} kcal）`,
                    )
                    .with("required_pace", () => "必要な速さの上限")
                    .with("minimum_energy", () => "1日の目安の下限")
                    .exhaustive(),
                )
                .join("、")
        }`,
      ],
    )
    .exhaustive();
};

const formatKcalChange = (kcal: number): string => {
  const rounded = Math.round(kcal);
  return `${rounded === 0 ? "±" : rounded > 0 ? "+" : ""}${rounded} kcal`;
};

const formatSupplementaryNutrients = ({
  supplementary,
}: Pick<ReplyContextNutrients, "supplementary">): string => {
  const isUnknown = (name: SupplementaryNutrientName) => supplementary[name].type === "unknown";
  const unknownLabels = dishScreenSupplementaryNutrientNames
    .filter(isUnknown)
    .map((name) => supplementaryNutrientFormats[name].label);
  return [
    ...dishScreenSupplementaryNutrientNames
      .filter((name) => !isUnknown(name))
      .map((name) => {
        const { label, fractionDigits } = supplementaryNutrientFormats[name];
        return formatAmount(
          supplementary[name],
          `${label} `,
          ` ${nutrientUnits[name].unit}`,
          fractionDigits,
        );
      }),
    ...(unknownLabels.length === 0 ? [] : [`不明（${unknownLabels.join("・")}）`]),
  ].join("、");
};
