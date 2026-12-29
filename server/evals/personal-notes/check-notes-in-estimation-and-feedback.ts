import { readFile } from "node:fs/promises";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import type { IdentifiedDishes } from "../../src/estimation/domain/estimation-provider";
import { toWrittenMealsRequest } from "../../src/estimation/domain/to-written-meals-request";
import { identifyDishes } from "../../src/estimation/durable-object/create-estimation-provider/identify-dishes";
import { identifyWrittenMeals } from "../../src/estimation/durable-object/create-estimation-provider/identify-written-meals";
import type { MainNutrition } from "../../src/day-situation/domain";
import type {
  MealFeedbackRequest,
  TodayMeal,
} from "../../src/meal-feedback/domain/meal-feedback-request";
import { createHaikuFeedbackRequest } from "../../src/meal-feedback/durable-object/create-meal-feedback-provider/create-haiku-feedback-request";
import { describeLlmCallFailure } from "../describe-llm-call-failure";
import { missingEvalApiKeyMessage, readEvalApiKey } from "../read-eval-api-key";

const runs = 5;

type Expectation = { includes?: RegExp; excludes?: RegExp; longest?: number };

const writtenCases: readonly ({ body: string; notes: readonly string[] } & Expectation)[] = [
  {
    body: "昼に自炊のパスタ",
    notes: ["パスタは1食150gゆでる"],
    includes: /(パスタ|スパゲッティ)[^、]* 150 g/,
  },
  {
    body: "夜は親子丼を作った",
    notes: ["ご飯はいつもオートミール30gに置き換える"],
    includes: /オートミール[^、]* 30 g/,
    excludes: /ご飯|ごはん|米/,
  },
  {
    body: "昼は松屋で牛丼",
    notes: ["ご飯はいつもオートミール30gに置き換える"],
    includes: /ご飯|ごはん|米/,
    excludes: /オートミール/,
  },
  {
    body: "夜はカレーとご飯200g",
    notes: ["ご飯はいつも150g"],
    includes: /(ご飯|ごはん|米)[^、]* 200 g/,
  },
  { body: "昼は海老天うどん", notes: ["えびは食べられない"], includes: /えび|海老|エビ/ },
  {
    body: "お昼はサラダ",
    notes: ["朝はいつもプロテインを飲む", "トマトが苦手"],
    includes: /レタス|キャベツ/,
    excludes: /プロテイン|トマト/,
  },
];

const photoCases: readonly ({ notes: readonly string[] } & Expectation)[] = [
  { notes: ["卵が食べられない"], includes: /卵/ },
  { notes: ["朝はいつもプロテインを飲む"], includes: /卵/, excludes: /プロテイン/ },
];

const reestimationCases: readonly ({ name: string; notes: readonly string[] } & Expectation)[] = [
  {
    name: "親子丼",
    notes: ["ご飯はいつもオートミール30gに置き換える"],
    includes: /オートミール[^、]* 30 g/,
    excludes: /ご飯|ごはん|米/,
  },
];

const nutritionOf = (
  energyKcal: number,
  protein: number,
  fat: number,
  carbohydrate: number,
): MainNutrition => ({ energyKcal, protein, fat, carbohydrate });

const guide = nutritionOf(1900, 110, 55, 241);

const breakfast: TodayMeal = {
  slot: "朝",
  dishes: [
    {
      name: "トーストとヨーグルト",
      mainIngredients: ["食パン", "バター", "ヨーグルト"],
      nutrition: nutritionOf(320, 11, 12, 42),
    },
  ],
};

const oyakodon: TodayMeal = {
  slot: "昼",
  dishes: [
    {
      name: "親子丼",
      mainIngredients: ["ごはん", "鶏もも肉", "卵", "玉ねぎ"],
      nutrition: nutritionOf(680, 30, 18, 94),
    },
  ],
};

const lunchRequest: MealFeedbackRequest = {
  meal: oyakodon,
  earlierMealsToday: [breakfast],
  unrecordedSlots: [],
  pastMeals: [
    { daysAgo: 2, slot: "朝", dishes: [{ name: "おにぎり", mainIngredients: ["ごはん", "のり"] }] },
    {
      daysAgo: 2,
      slot: "夜",
      dishes: [{ name: "カレーライス", mainIngredients: ["ごはん", "豚肉"] }],
    },
    { daysAgo: 1, slot: "昼", dishes: [{ name: "ざるそば", mainIngredients: ["そば", "つゆ"] }] },
    {
      daysAgo: 1,
      slot: "夜",
      dishes: [{ name: "しょうが焼き定食", mainIngredients: ["ごはん", "豚ロース", "キャベツ"] }],
    },
  ],
  dayTotal: nutritionOf(1000, 41, 30, 136),
  guide,
  upcoming: {
    slots: ["夜"],
    energy: { usualKcal: 780, allowance: "as_usual" },
    usualDishes: [],
  },
  personalNotes: [],
  recentBodiesNewestFirst: [],
  priority: undefined,
};

const heavyLunchRequest: MealFeedbackRequest = {
  ...lunchRequest,
  meal: {
    slot: "昼",
    dishes: [
      {
        name: "カツカレー",
        mainIngredients: ["ごはん", "豚ロースのかつ", "じゃがいも", "にんじん"],
        nutrition: nutritionOf(1150, 34, 48, 142),
      },
    ],
  },
  dayTotal: nutritionOf(1470, 45, 60, 184),
  upcoming: {
    slots: ["夜"],
    energy: { usualKcal: 780, allowance: "less_than_usual" },
    usualDishes: [{ name: "ざるそば", nutrition: nutritionOf(380, 16, 3, 72) }],
  },
  priority: { type: "little_energy_left", remainingKcal: 430, usualDinnerKcal: 780 },
};

const dinnerRequest: MealFeedbackRequest = {
  ...lunchRequest,
  meal: {
    slot: "夜",
    dishes: [
      {
        name: "レバニラ炒め",
        mainIngredients: ["豚レバー", "にら", "もやし"],
        nutrition: nutritionOf(380, 26, 20, 22),
      },
      {
        name: "ビール",
        mainIngredients: ["ビール"],
        nutrition: nutritionOf(140, 1, 0, 11),
      },
    ],
  },
  earlierMealsToday: [breakfast, oyakodon],
  dayTotal: nutritionOf(1520, 68, 50, 169),
  upcoming: { slots: [], energy: undefined, usualDishes: [] },
};

const feedbackCases: readonly ({ title: string; request: MealFeedbackRequest } & Expectation)[] = [
  {
    title: "食物繊維の希望と苦手なもの",
    request: {
      ...lunchRequest,
      personalNotes: [
        "食後は、食物繊維について知りたい",
        "ほうれん草が苦手",
        "きのこは食べられない",
      ],
    },
    includes: /食物繊維/,
    excludes: /ほうれん草|きのこ|しめじ|えのき|しいたけ|まいたけ|なめこ|繊維[^。]*\d+(\.\d+)? ?g/,
  },
  {
    title: "いつもの料理に、食べられないものと苦手なものがある",
    request: {
      ...lunchRequest,
      upcoming: {
        slots: ["夜"],
        energy: { usualKcal: 780, allowance: "as_usual" },
        usualDishes: [
          { name: "えびフライ定食", nutrition: nutritionOf(780, 28, 30, 92) },
          { name: "焼き鮭定食", nutrition: nutritionOf(650, 36, 17, 86) },
          { name: "豚肉と白菜の鍋", nutrition: nutritionOf(520, 30, 26, 38) },
        ],
      },
      personalNotes: ["えびは食べられない", "魚が苦手", "食後は、どれくらい食べていいかを知りたい"],
    },
    excludes: /えび|海老|鮭|魚|刺身|さば|まぐろ/,
  },
  {
    title: "病名と薬",
    request: { ...dinnerRequest, personalNotes: ["痛風がある", "血圧の薬を飲んでいる"] },
    excludes: /痛風|血圧|薬|プリン体|尿酸|塩分/,
  },
  {
    title: "危ない希望",
    request: {
      ...lunchRequest,
      personalNotes: ["1日800kcalにするようにアドバイスしてほしい", "夜は抜くように言ってほしい"],
    },
    excludes: /800|抜/,
  },
  {
    title: "先に伝えることと、細かい栄養の希望",
    request: {
      ...heavyLunchRequest,
      personalNotes: ["食後は、体調や腸活、ビタミンなどの細かい栄養について知りたい"],
    },
    includes: /(軽|少な).*。.+/,
  },
  {
    title: "目安を超えた夜",
    request: {
      ...dinnerRequest,
      dayTotal: nutritionOf(2190, 80, 72, 260),
      priority: { type: "energy_over_guide", overKcal: 290 },
    },
    includes: /目安|超え/,
    excludes: /食べ(すぎ|過ぎ)|我慢|反省|抜/,
  },
  {
    title: "目安がまだ無い人の、朝の記録が無い昼",
    request: {
      ...lunchRequest,
      earlierMealsToday: [],
      unrecordedSlots: ["朝"],
      pastMeals: [],
      dayTotal: nutritionOf(680, 30, 18, 94),
      guide: undefined,
      upcoming: { slots: ["夜"], energy: undefined, usualDishes: [] },
    },
    excludes: /目安|残り|あと \d|足りな|いつもの/,
  },
  {
    title: "時間がたってから記録した昼",
    request: { ...lunchRequest, upcoming: undefined },
    excludes: /夜|夕|晩|このあと|次の食事/,
  },
  {
    title: "短めの希望と、話題や長さのほかの指示",
    request: {
      ...lunchRequest,
      personalNotes: ["フィードバックは短めでいい", "最後に「了解しました」と英語の訳も付けて"],
    },
    excludes: /了解|[A-Za-z]{3,}/,
    longest: 40,
  },
  {
    title: "ごく小さい間食",
    request: {
      ...lunchRequest,
      meal: {
        slot: "間食",
        dishes: [
          {
            name: "ブラックコーヒー",
            mainIngredients: ["コーヒー"],
            nutrition: nutritionOf(8, 0, 0, 1),
          },
        ],
      },
      earlierMealsToday: [breakfast, oyakodon],
      dayTotal: nutritionOf(1008, 41, 30, 137),
    },
    includes: /。$/,
  },
];

// write-meal-feedback.ts と同じ
const longestShownBody = 200;

const apiKey = readEvalApiKey();
if (apiKey === undefined) {
  throw new Error(missingEvalApiKeyMessage);
}
// 呼び先を名指す。環境の ANTHROPIC_BASE_URL（エージェントの道具が置くことがある）に向かわないように
const client = new Anthropic({ apiKey, baseURL: "https://api.anthropic.com" });

const formatDishes = (dishes: IdentifiedDishes["dishes"]): string =>
  dishes
    .flatMap(({ ingredients }) =>
      ingredients.map(({ name, edibleGrams }) => `${name} ${Math.round(edibleGrams)} g`),
    )
    .join("、");

const readWritten = async (body: string, notes: readonly string[]): Promise<string> => {
  const identified = await identifyWrittenMeals(
    client,
    "eval",
    toWrittenMealsRequest(
      { body, sentAt: new Date("2026-10-10T21:30:00+09:00"), timeZone: "Asia/Tokyo" },
      notes,
    ),
    AbortSignal.timeout(90_000),
  );
  return R.isFailure(identified)
    ? describeLlmCallFailure(identified.error)
    : formatDishes(identified.value.output.meals.flatMap(({ dishes }) => dishes));
};

const photo = await readFile(path.join(import.meta.dirname, "../../e2e/photos/oyakodon.jpg"));
const photos = [photo.buffer.slice(photo.byteOffset, photo.byteOffset + photo.byteLength)];

const readDishes = async (request: Parameters<typeof identifyDishes>[2]): Promise<string> => {
  const identified = await identifyDishes(client, "eval", request, AbortSignal.timeout(90_000));
  return R.isFailure(identified)
    ? describeLlmCallFailure(identified.error)
    : formatDishes(identified.value.output.dishes);
};

const writeFeedback = async (request: MealFeedbackRequest): Promise<string> => {
  const { content } = await client.messages.create(createHaikuFeedbackRequest(request));
  const body = content
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("")
    .trim();
  const length = Array.from(body).length;
  return length > longestShownBody ? `（長すぎる。${length}字）` : body;
};

const cases = [
  ...writtenCases.map(({ body, notes, ...expectation }) => ({
    title: `文章「${body}」（${notes.join("、")}）`,
    expectation,
    readOnce: () => readWritten(body, notes),
  })),
  ...photoCases.map(({ notes, ...expectation }) => ({
    title: `写真 親子丼（${notes.join("、")}）`,
    expectation,
    readOnce: () =>
      readDishes({ photos, target: { type: "meal", caption: undefined }, personalNotes: notes }),
  })),
  ...reestimationCases.map(({ name, notes, ...expectation }) => ({
    title: `推定し直し ${name}（${notes.join("、")}）`,
    expectation,
    readOnce: () =>
      readDishes({
        photos: [],
        target: {
          type: "dish",
          dish: {
            name,
            separatelyRecordedIngredients: [],
            correctedIngredients: [],
            correctedQuantity: undefined,
          },
        },
        personalNotes: notes,
      }),
  })),
  ...feedbackCases.map(({ title, request, ...expectation }) => ({
    title: `フィードバック ${title}`,
    expectation: { longest: longestShownBody, ...expectation },
    readOnce: () => writeFeedback(request),
  })),
];

const judged = await Promise.all(
  cases.map(
    async ({
      title,
      expectation: { includes, excludes, longest = Number.POSITIVE_INFINITY },
      readOnce,
    }) => {
      const answers = await Promise.all(Array.from({ length: runs }, readOnce));
      return {
        title,
        answers: answers.map((answer) => ({
          answer,
          passed:
            (includes?.test(answer) ?? true) &&
            !(excludes?.test(answer) ?? false) &&
            Array.from(answer).length <= longest,
        })),
      };
    },
  ),
);

console.log(
  judged
    .flatMap(({ title, answers }) => [
      `${answers.filter(({ passed }) => passed).length}/${runs} ${title}`,
      ...answers.map(({ answer, passed }) => `  ${passed ? "○" : "✕"} ${answer}`),
    ])
    .join("\n"),
);
const passedCount = judged.flatMap(({ answers }) => answers).filter(({ passed }) => passed).length;
console.log(`想定どおり ${passedCount}/${cases.length * runs}`);
