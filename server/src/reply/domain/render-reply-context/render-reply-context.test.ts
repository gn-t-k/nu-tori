import { beforeEach, describe, expect, test } from "vitest";
import { type RecordId, recordIdSchema } from "../../../domain/record-id";
import type { Pace } from "../../../goal/domain/compute-pace";
import type { ReplyContext, ReplyContextWeeklyReview } from "../reply-context";
import type { CorrectableMeal } from "../correctable-meal";
import { buildDaySituation } from "../testing/build-day-situation";
import { unknownSupplementaryNutrients } from "../testing/unknown-supplementary-nutrients";
import { type ReplyContextBlock, renderReplyContext } from "./index";

describe("返事に渡す文脈の文", () => {
  let mealId: RecordId;
  let context: ReplyContext;
  beforeEach(() => {
    mealId = recordIdSchema.parse("00000000-0000-4000-8000-000000000004");
    context = {
      window: [
        {
          type: "user_utterance",
          at: "2026-10-10T07:00",
          body: "朝ごはん何がいい？",
          photoIds: [],
        },
        { type: "ai_utterance", at: "2026-10-10T07:00", body: "たんぱく質を足しましょう" },
        { type: "weight_recorded", at: "2026-10-10T07:50", weightKg: 72.4 },
        {
          type: "meal_recorded",
          at: "2026-10-10T12:40",
          mealId,
          eatenAt: "2026-10-10T12:30",
          dishNames: ["親子丼", "味噌汁"],
        },
        { type: "meal_feedback", at: "2026-10-10T12:41", mealId, body: "ごはんが6割くらいです。" },
      ],
      structuredValues: {
        sentAt: { at: "2026-10-10T13:00", dayOfWeek: "saturday" },
        todayMeals: [
          {
            mealId,
            eatenAt: "2026-10-10T12:30",
            estimation: "settled",
            dishes: [
              {
                name: "親子丼",
                quantity: { value: 1, unit: "杯" },
                nutrients: {
                  energyKcal: { type: "exactly", value: 650.4 },
                  proteinG: { type: "exactly", value: 30.26 },
                  fatG: { type: "at_least", value: 18 },
                  carbohydrateG: { type: "unknown" },
                  supplementary: {
                    ...unknownSupplementaryNutrients,
                    fiber_g: { type: "at_least", value: 2.34 },
                    salt_equivalent_g: { type: "exactly", value: 3.21 },
                    vitamin_b1_mg: { type: "exactly", value: 0.256 },
                  },
                },
              },
            ],
          },
        ],
        todayNutrients: {
          energyKcal: { type: "exactly", value: 650.4 },
          proteinG: { type: "exactly", value: 30.26 },
          fatG: { type: "at_least", value: 18 },
          carbohydrateG: { type: "unknown" },
          supplementary: {
            ...unknownSupplementaryNutrients,
            fiber_g: { type: "at_least", value: 2.34 },
            salt_equivalent_g: { type: "exactly", value: 3.21 },
            vitamin_b1_mg: { type: "exactly", value: 0.256 },
          },
        },
        daySituation: buildDaySituation(),
        yesterdayMeals: [],
        unrepeatableMeals: [],
        previousDays: [{ calendarDay: "2026-10-09", recorded: false }],
        weeklyWeightTrend: [{ firstDay: "2026-10-04", lastDay: "2026-10-10", trendKg: 72.45 }],
        lastWeightRecord: { at: "2026-10-10T07:50", weightKg: 72.4 },
        goal: undefined,
        personalNotes: [],
        correctableMeals: undefined,
        userEditedMeals: [],
      },
      newUtterance: { at: "2026-10-10T13:00", body: "このあと何を食べたらいい？", photoIds: [] },
    };
  });

  describe("前の発言と新しい発言に写真が付いているとき", () => {
    let texts: readonly string[];
    beforeEach(() => {
      const earlierPhotoId = recordIdSchema.parse("00000000-0000-4000-8000-000000000021");
      const newPhotoId = recordIdSchema.parse("00000000-0000-4000-8000-000000000022");
      texts = renderReplyContext({
        ...context,
        window: [
          {
            type: "user_utterance",
            at: "2026-10-10T07:00",
            body: "",
            photoIds: [earlierPhotoId],
          },
        ],
        newUtterance: { at: "2026-10-10T13:00", body: "どれがいい？", photoIds: [newPhotoId] },
      }).map(({ text }) => text);
    });

    test("前の写真には、ID と、ツールで見てから答えることを書くこと", () => {
      expect(texts.slice(0, -1).join("\n")).toContain(
        "（文は無く、写真だけ。写っていたものを尋ねられたら、写真が終わりに付いていなければ、view_photos で見てから答える。写真 ID: 00000000-0000-4000-8000-000000000021）",
      );
    });

    test("新しい発言の写真には、ID だけを書くこと", () => {
      expect(texts.at(-1)).toContain(
        "どれがいい？（写真 ID: 00000000-0000-4000-8000-000000000022）",
      );
    });
  });

  describe("窓に発言と記録の印があるとき", () => {
    let blocks: readonly ReplyContextBlock[];
    beforeEach(() => {
      blocks = renderReplyContext(context);
    });

    test("文脈の窓、構造化した値、新しい発言の順に並べること", () => {
      expect(blocks.map(({ kind }) => kind)).toEqual([
        ...context.window.map(() => "window"),
        "window",
        "structured_values",
        "new_utterance",
      ]);
    });

    test("窓の終わりに1件足しても、前の塊を変えないこと", () => {
      const windowTexts = blocks.filter(({ kind }) => kind === "window").map(({ text }) => text);
      const appended = renderReplyContext({
        ...context,
        window: [
          ...context.window,
          { type: "user_utterance", at: "2026-10-10T12:50", body: "足りてる？", photoIds: [] },
        ],
      });

      expect(appended.map(({ text }) => text).slice(0, windowTexts.length)).toEqual(windowTexts);
    });

    test("同じものを記録できない料理が無ければ、その節を出さないこと", () => {
      expect(blocks.map(({ text }) => text).join("\n")).not.toContain("同じものを記録できない料理");
    });

    test("同じものを記録できない料理があれば、食事の日時と名前を並べること", () => {
      const rendered = renderReplyContext({
        ...context,
        structuredValues: {
          ...context.structuredValues,
          unrepeatableMeals: [{ eatenAt: "2026-10-09T19:30", dishNames: ["醤油ラーメン"] }],
        },
      });

      expect(rendered.map(({ text }) => text).join("\n")).toContain("10/09(金) 19:30 醤油ラーメン");
    });

    test("自分で直した食事が無ければ、その節を出さないこと", () => {
      expect(blocks.map(({ text }) => text).join("\n")).not.toContain("自分で直した食事");
    });

    test("自分で直した食事があれば、直した日時と、直したところの今の値を並べること", () => {
      const rendered = renderReplyContext({
        ...context,
        structuredValues: {
          ...context.structuredValues,
          userEditedMeals: [
            {
              mealId,
              day: "today",
              eatenAt: "2026-10-10T12:40",
              lastEditedAt: "2026-10-10T12:55",
              editedItems: [
                { type: "eaten_at" },
                { type: "dish", name: "親子丼", quantity: { value: 0.8, unit: "杯" } },
                { type: "dish", name: "味噌汁", quantity: undefined },
                {
                  type: "ingredient",
                  dishName: "親子丼",
                  name: "ご飯",
                  quantity: { value: 120, unit: "g" },
                },
              ],
            },
          ],
        },
      });

      expect(rendered.at(-2)?.text).toContain(
        "- 今日 12:40 の食事（食事 ID: 00000000-0000-4000-8000-000000000004）を、10/10(土) 12:55 に直した。直したところの今の値: 食べた時刻 12:40、親子丼 0.8 杯、味噌汁、親子丼のご飯 120 g",
      );
    });

    test("記録の印を、時刻と料理の名前と食事の ID の1行にすること", () => {
      expect(blocks.map(({ text }) => text)).toContain(
        "\n10/10(土) 12:40 食事を記録（親子丼、味噌汁。食事 ID: 00000000-0000-4000-8000-000000000004）",
      );
    });

    test("食事へのひとことを、出した時刻と食事の ID と本文の1行にすること", () => {
      expect(blocks.map(({ text }) => text)).toContain(
        "\n10/10(土) 12:41 あなた（記録した食事へのひとこと。食事 ID: 00000000-0000-4000-8000-000000000004）: ごはんが6割くらいです。",
      );
    });

    test("料理ごとの栄養を、以上と不明を書き分けて丸めること", () => {
      expect(blocks.at(-2)?.text).toContain(
        "親子丼（1 杯）: 650 kcal、P 30.3 g、F 18 g 以上、C 不明",
      );
    });

    test("主な栄養のあとに、ほかの栄養を並べ、分からないものは名前だけをまとめること", () => {
      expect(blocks.at(-2)?.text).toContain(
        "C 不明。食物繊維 2.3 g 以上、食塩相当量 3.2 g、ビタミンB1 0.26 mg、不明（カルシウム・鉄・カリウム・マグネシウム・ビタミンA・ビタミンB2・ビタミンC・ビタミンD）",
      );
    });

    test("送った日時を、年から続けて書くこと", () => {
      expect(blocks.at(-2)?.text).toContain("\n送った日時: 2026/10/10(土) 13:00\n");
    });

    test("今日の食事の合計を1行にすること", () => {
      expect(blocks.at(-2)?.text).toContain("今日の合計: 650 kcal、P 30.3 g、F 18 g 以上、C 不明");
    });

    test("新しい発言に、送った時刻と本文を書くこと", () => {
      expect(blocks.at(-1)?.text).toBe("10/10(土) 13:00 ユーザー: このあと何を食べたらいい？");
    });

    test("目標が無いとき、目標の節を書かないこと", () => {
      expect(blocks.at(-2)?.text).not.toContain("目標");
    });
  });

  test("事情や好みがあるとき、記録の値の終わりに1つずつ並べること", () => {
    const text = renderReplyContext({
      ...context,
      structuredValues: {
        ...context.structuredValues,
        personalNotes: ["えびは食べられない", "夕飯はコンビニで買うことが多い"],
      },
    }).at(-2)?.text;

    expect(text).toMatch(
      /\n\n## この人の事情や好み\n- えびは食べられない\n- 夕飯はコンビニで買うことが多い$/,
    );
  });

  const renderWithRemoval = (removal: CorrectableMeal["removal"]) =>
    renderReplyContext({
      ...context,
      structuredValues: {
        ...context.structuredValues,
        correctableMeals: [
          {
            mealId,
            day: "today",
            eatenAt: "2026-10-10T15:20",
            removal,
            dishes: [
              {
                number: 1,
                dishId: mealId,
                name: "プロテインバー",
                quantity: { value: 1, unit: "本", gramsPerUnit: 45 },
                isShopPublished: false,
                ingredients: [],
              },
            ],
            dishVersions: [{ dishId: mealId, version: 1 }],
          },
        ],
      },
    }).at(-2)?.text;

  test("直せる食事があるとき、料理と材料を番号と量つきで記録の値の終わりに並べること", () => {
    const text = renderReplyContext({
      ...context,
      structuredValues: {
        ...context.structuredValues,
        correctableMeals: [
          {
            mealId,
            day: "yesterday",
            eatenAt: "2026-10-09T19:30",
            removal: "after_confirmation",
            dishes: [
              {
                number: 1,
                dishId: mealId,
                name: "親子丼",
                quantity: { value: 0.33, unit: "人前", gramsPerUnit: 400 },
                isShopPublished: false,
                ingredients: [
                  {
                    number: 2,
                    ingredientId: mealId,
                    name: "ご飯",
                    quantity: { value: 66.6667, unit: "g", gramsPerUnit: 1 },
                  },
                ],
              },
              {
                number: 3,
                dishId: mealId,
                name: "漬物",
                quantity: { value: 1, unit: "皿", gramsPerUnit: 30 },
                isShopPublished: false,
                ingredients: [],
              },
            ],
            dishVersions: [
              { dishId: mealId, version: 1 },
              { dishId: mealId, version: 1 },
            ],
          },
        ],
      },
    }).at(-2)?.text;

    expect(
      text?.endsWith(
        [
          "",
          "## 直せる料理と材料",
          "- 昨日 19:30 の食事（食事 ID: 00000000-0000-4000-8000-000000000004。食事ごと食べていなければ、まだ消さずに、消していいか尋ねる）",
          "  - 1. 親子丼 0.33 人前",
          "    - 2. ご飯 66.67 g",
          "  - 3. 漬物 1 皿",
        ].join("\n"),
      ),
    ).toBe(true);
  });

  describe("直せる料理に、お店の公表値の料理があるとき", () => {
    test("その料理に印を付け、大きさの違いは名前を、一緒に伝えられた量も直すことを、一覧の終わりに添えること", () => {
      const text = renderReplyContext({
        ...context,
        structuredValues: {
          ...context.structuredValues,
          correctableMeals: [
            {
              mealId,
              day: "today",
              eatenAt: "2026-10-10T12:20",
              removal: "on_meal_screen",
              dishes: [
                {
                  number: 1,
                  dishId: mealId,
                  name: "見本丼 並盛（見本屋）",
                  quantity: { value: 1, unit: "食", gramsPerUnit: 0 },
                  isShopPublished: true,
                  ingredients: [],
                },
              ],
              dishVersions: [
                { dishId: mealId, version: 1 },
                { dishId: mealId, version: 1 },
              ],
            },
          ],
        },
      }).at(-2)?.text;

      expect(text).toMatch(
        /\n {2}- 1\. 見本丼 並盛（見本屋） 1 食（お店の公表値）\n- 「お店の公表値」と添えた料理の大きさの違い[^\n]*rename[^\n]*\n- [^\n]*rename と量の直しの両方[^\n]*\n- [^\n]*1食のどれくらいかを尋ねる$/,
      );
    });
  });

  describe("直せる料理が1つだけの食事があるとき", () => {
    test("確かめてから消す食事なら、消していいか尋ねることを、食事にも料理にも添えること", () => {
      expect(renderWithRemoval("after_confirmation")).toMatch(
        /\n- 今日 15:20 の食事（食事 ID: [^）]*。食事ごと食べていなければ、まだ消さずに、消していいか尋ねる）\n {2}- 1\. プロテインバー 1 本（この食事の料理はこれだけ。食べていなければ、まだ消さずに、食事の記録を消していいか尋ねる）$/,
      );
    });

    test("すぐ消せる食事なら、確かめずに消すと添えること", () => {
      expect(renderWithRemoval("immediate")).toMatch(
        /。食事ごと食べていなければ、確かめずに消す）\n {2}- 1\. プロテインバー 1 本$/,
      );
    });

    test("消していいか確かめた食事なら、「はい」なら消すと添えること", () => {
      expect(renderWithRemoval("confirmed")).toMatch(
        /。消していいか確かめたので、「はい」なら食事ごと消す）\n {2}- 1\. プロテインバー 1 本$/,
      );
    });

    test("書いて直せない料理がほかにある食事なら、食事の画面で消してもらうと添えること", () => {
      expect(renderWithRemoval("on_meal_screen")).toMatch(
        /。食事ごと食べていなければ、食事の画面で消してもらう）\n {2}- 1\. プロテインバー 1 本$/,
      );
    });
  });

  const renderWithoutCorrectableMeals = (
    todayMeals: ReplyContext["structuredValues"]["todayMeals"],
  ): string | undefined =>
    renderReplyContext({
      ...context,
      structuredValues: { ...context.structuredValues, todayMeals, correctableMeals: [] },
    }).at(-2)?.text;

  test("直せる食事が1つも無いとき、直せる料理と材料は無しと書くこと", () => {
    const text = renderWithoutCorrectableMeals(context.structuredValues.todayMeals);

    expect(text?.endsWith("\n## 直せる料理と材料\n無し")).toBe(true);
  });

  test("年の初めの日には、昨日を前の年の日付で書くこと", () => {
    const blocks = renderReplyContext({
      ...context,
      structuredValues: {
        ...context.structuredValues,
        sentAt: { at: "2027-01-01T06:14", dayOfWeek: "friday" },
      },
    });

    expect(blocks.map(({ text }) => text).join("\n")).toContain("## 昨日（2026-12-31）の食事\n");
  });

  test("今日の食事に推定しているところのものがあるとき、まだ直せないと書くこと", () => {
    const text = renderWithoutCorrectableMeals([
      ...context.structuredValues.todayMeals,
      { mealId, eatenAt: "2026-10-10T12:50", estimation: "awaiting", dishes: [] },
    ]);

    expect(
      text?.endsWith(
        "\n- 今日 12:50 の食事は、推定しているところなので、まだ直せない（終わってからもう一度伝えてもらう）",
      ),
    ).toBe(true);
  });

  const renderWithSituation = (overrides: Parameters<typeof buildDaySituation>[0]) =>
    renderReplyContext({
      ...context,
      structuredValues: {
        ...context.structuredValues,
        daySituation: buildDaySituation(overrides),
      },
    }).at(-2)?.text;

  test("目安を超えた日は、目安との差と、次の食事と、使える量の判断を書くこと", () => {
    const text = renderWithSituation({
      unrecordedSlots: ["朝"],
      dayTotal: { energyKcal: 1800, protein: 90, fat: 45, carbohydrate: 200 },
      guide: { energyKcal: 1600, protein: 100, fat: 45, carbohydrate: 210 },
      upcoming: {
        slots: ["夜"],
        energy: { usualKcal: 560, allowance: "less_than_usual" },
        usualDishes: [],
      },
    });

    expect(text).toContain(
      [
        "## 今日の状況（食事の振り返りと、次の食事のアドバイスに使う）",
        "朝は記録が無い（食べていないとは限らない）",
        "1日の目安との差: カロリーは 200 kcal 超えている、たんぱく質はあと 10 g、脂質は 45 g 食べている、炭水化物はあと 10 g",
        "次の食事: 夜の食事（今日の残りは夜）",
        "このあとの食事に使える量: ふだんより少ない。軽めにするとちょうどよい。「ゆとり」「余裕」とは言わない",
        "",
      ].join("\n"),
    );
  });

  test("栄養の分からない食事がある日は、目安との差を出せないと書き、使える量を書かないこと", () => {
    const text = renderWithSituation({
      guide: { energyKcal: 1600, protein: 100, fat: 45, carbohydrate: 210 },
      upcoming: { slots: ["昼", "夜"], energy: undefined, usualDishes: [] },
    });

    expect(text).toContain(
      [
        "## 今日の状況（食事の振り返りと、次の食事のアドバイスに使う）",
        "1日の目安との差: 栄養の分からない食事があるので、出せない",
        "次の食事: 昼の食事（今日の残りは昼と夜）",
        "",
      ].join("\n"),
    );
  });

  test("目安が無く、夜の食事まで済んだ日は、次の食事を明日の朝食とだけ書くこと", () => {
    expect(renderWithSituation({})).toContain(
      [
        "## 今日の状況（食事の振り返りと、次の食事のアドバイスに使う）",
        "次の食事: 明日の朝食（今日は夜の食事まで済んでいる）",
        "",
      ].join("\n"),
    );
  });

  test("直しを見せられないアプリへの返事のとき、直せる料理と材料の節を書かないこと", () => {
    const text = renderReplyContext(context).at(-2)?.text;

    expect(text).not.toContain("直せる料理と材料");
  });

  describe("減量の目標があるとき", () => {
    let text: string | undefined;
    beforeEach(() => {
      text = renderReplyContext({
        ...context,
        structuredValues: {
          ...context.structuredValues,
          goal: {
            direction: "lose",
            deadlineOn: "2027-02-01",
            targetWeightKg: 68.45,
            restResumesOn: undefined,
            dailyGuide: { energyKcal: 2000, proteinG: 105, fatG: 55, carbohydrateG: 270 },
            expenditureKcal: 2350,
            latestWeeklyReview: undefined,
            pace: undefined,
          },
        },
      }).at(-2)?.text;
    });

    test("目標の向き・期限・目標体重と、今日の1日の目安と推定消費カロリーを書くこと", () => {
      expect(text).toContain(
        [
          "## 目標",
          "減量。期限 2027/02/01(月)、目標体重 68.5 kg",
          "今日の1日の目安: 2000 kcal、P 105 g、F 55 g、C 270 g",
          "推定消費カロリー: 2350 kcal",
        ].join("\n"),
      );
    });
  });

  test("目標を休み中のとき、戻る日と、いまの目安が体重を保つ量であることを、目標の次に書くこと", () => {
    const text = renderReplyContext({
      ...context,
      structuredValues: {
        ...context.structuredValues,
        goal: {
          direction: "lose",
          deadlineOn: "2027-02-08",
          targetWeightKg: 68.5,
          restResumesOn: "2026-10-16",
          dailyGuide: { energyKcal: 2350, proteinG: 105, fatG: 65, carbohydrateG: 336 },
          expenditureKcal: 2350,
          latestWeeklyReview: undefined,
          pace: undefined,
        },
      },
    }).at(-2)?.text;

    expect(text).toContain(
      [
        "減量。期限 2027/02/08(月)、目標体重 68.5 kg",
        "休み中: 10/16(金)に、休む前の1日の目安に戻る。それまでの1日の目安は体重を保つ量で、期限は休む日数だけ延びている",
        "今日の1日の目安: 2350 kcal、P 105 g、F 65 g、C 336 g",
      ].join("\n"),
    );
  });

  describe("維持の目標で、1日の目安と推定消費カロリーが無いとき", () => {
    let text: string | undefined;
    beforeEach(() => {
      text = renderReplyContext({
        ...context,
        structuredValues: {
          ...context.structuredValues,
          goal: {
            direction: "maintain",
            deadlineOn: undefined,
            targetWeightKg: 72,
            restResumesOn: undefined,
            dailyGuide: undefined,
            expenditureKcal: undefined,
            latestWeeklyReview: undefined,
            pace: undefined,
          },
        },
      }).at(-2)?.text;
    });

    test("期限を書かず、1日の目安と推定消費カロリーをなしと書くこと", () => {
      expect(text).toContain(
        ["## 目標", "維持。目標体重 72 kg", "今日の1日の目安: なし", "推定消費カロリー: なし"].join(
          "\n",
        ),
      );
    });
  });

  const renderWithReview = (latestWeeklyReview: ReplyContextWeeklyReview) =>
    renderReplyContext({
      ...context,
      structuredValues: {
        ...context.structuredValues,
        goal: {
          direction: "lose",
          deadlineOn: "2027-02-01",
          targetWeightKg: 68.5,
          restResumesOn: undefined,
          dailyGuide: { energyKcal: 1850, proteinG: 105, fatG: 55, carbohydrateG: 270 },
          expenditureKcal: 2330,
          latestWeeklyReview,
          pace: undefined,
        },
      },
    }).at(-2)?.text;

  describe("目標に直近の週の見直しがあるとき", () => {
    describe("見直せた週で、上限と下限に当たったとき", () => {
      let text: string | undefined;
      beforeEach(() => {
        text = renderWithReview({
          type: "reviewed",
          effectiveOn: "2026-10-05",
          limitHits: ["weekly_change", "minimum_energy"],
          mainReason: "balance_change",
          dailyGuideChangeKcal: -150,
          expenditureChangeKcal: 20,
        });
      });

      test("月曜と、前の週からの変化と、主な理由と、当たった上限と下限を書くこと", () => {
        expect(text).toContain(
          [
            "直近の週の見直し: 10/05(月)から。前の週から1日の目安 -150 kcal、推定消費カロリー +20 kcal",
            "  主な理由: 1日に減らす（足す）分の変化",
            "  当たった上限と下限: 前の週からの変化の上限（±150 kcal）、1日の目安の下限",
          ].join("\n"),
        );
      });
    });

    describe("見直せた週で、上限にも下限にも当たらなかったとき", () => {
      let text: string | undefined;
      beforeEach(() => {
        text = renderWithReview({
          type: "reviewed",
          effectiveOn: "2026-10-05",
          limitHits: [],
          mainReason: "expenditure_change",
          dailyGuideChangeKcal: 0,
          expenditureChangeKcal: 0,
        });
      });

      test("当たった上限と下限をなしと書くこと", () => {
        expect(text).toContain(
          [
            "直近の週の見直し: 10/05(月)から。前の週から1日の目安 ±0 kcal、推定消費カロリー ±0 kcal",
            "  主な理由: 推定消費カロリーの変化",
            "  当たった上限と下限: なし",
          ].join("\n"),
        );
      });
    });

    describe("見送った週のとき", () => {
      let text: string | undefined;
      beforeEach(() => {
        text = renderWithReview({
          type: "deferred",
          effectiveOn: "2026-10-12",
          reason: "few_meal_records",
        });
      });

      test("月曜と理由と、前の週のままであることを書くこと", () => {
        expect(text).toContain(
          "直近の週の見直し: 10/12(月)から。見送った（食事の記録が少ない）。1日の目安と推定消費カロリーは前の週のまま",
        );
      });
    });
  });

  const renderLinesWithPace = (pace: Pace | undefined) =>
    renderReplyContext({
      ...context,
      structuredValues: {
        ...context.structuredValues,
        goal: {
          direction: "lose",
          deadlineOn: "2027-02-01",
          targetWeightKg: 68.5,
          restResumesOn: undefined,
          dailyGuide: undefined,
          expenditureKcal: undefined,
          latestWeeklyReview: undefined,
          pace,
        },
      },
    })
      .at(-2)
      ?.text.split("\n");

  describe("目標のその日のペース", () => {
    describe("間に合うとき", () => {
      let lines: string[] | undefined;
      beforeEach(() => {
        lines = renderLinesWithPace({
          status: "onTrack",
          actualKgPerWeek: -0.5,
          requiredKgPerWeek: -0.3,
        });
      });

      test("期限に目標体重へ届くと書くこと", () => {
        expect(lines).toContain("ペース: 今の体重の傾向の動きのままなら、期限に目標体重へ届く");
      });
    });

    describe("届かないとき", () => {
      let lines: string[] | undefined;
      beforeEach(() => {
        lines = renderLinesWithPace({
          status: "behind",
          shortfallKg: 1.2,
          actualKgPerWeek: -0.1,
          requiredKgPerWeek: -0.3,
        });
      });

      test("期限に目標体重まで届かない分を書くこと", () => {
        expect(lines).toContain(
          "ペース: 今の体重の傾向の動きのままだと、期限に目標体重まで 1.2 kg 届かない",
        );
      });
    });

    describe("言い切らないとき", () => {
      let lines: string[] | undefined;
      beforeEach(() => {
        lines = renderLinesWithPace({ status: "inconclusive", weightRecordDayCount: 2 });
      });

      test("直近に体重を記録した日の数を添えて、言い切れないと書くこと", () => {
        expect(lines).toContain(
          "ペース: 言い切れない（直近 14 日に体重を記録した日が 2 日しかない）",
        );
      });
    });

    describe("まだ出ないとき", () => {
      let lines: string[] | undefined;
      beforeEach(() => {
        lines = renderLinesWithPace({ status: "pending" });
      });

      test("目標を立てて日がたっていないので、まだ出ないと書くこと", () => {
        expect(lines).toContain(
          "ペース: まだ出ない（目標を立てたか、休みが終わって 14 日たっていない）",
        );
      });
    });

    describe("期限の日か達成した日を迎えたとき", () => {
      let lines: string[] | undefined;
      beforeEach(() => {
        lines = renderLinesWithPace({ status: "unavailable" });
      });

      test("なしと、その理由を書くこと", () => {
        expect(lines).toContain("ペース: なし（期限の日か達成した日を迎えた）");
      });
    });

    describe("維持の幅に収まっているとき", () => {
      let lines: string[] | undefined;
      beforeEach(() => {
        lines = renderLinesWithPace({ status: "maintenance", isWithinBand: true });
      });

      test("維持の幅に収まっていると書くこと", () => {
        expect(lines).toContain("ペース: 体重の傾向が目標体重の ±0.7 kg に収まっている");
      });
    });

    describe("維持の幅を外れているとき", () => {
      let lines: string[] | undefined;
      beforeEach(() => {
        lines = renderLinesWithPace({ status: "maintenance", isWithinBand: false });
      });

      test("維持の幅を外れていると書くこと", () => {
        expect(lines).toContain("ペース: 体重の傾向が目標体重の ±0.7 kg を外れている");
      });
    });

    describe("ペースを出せないとき", () => {
      let lines: string[] | undefined;
      beforeEach(() => {
        lines = renderLinesWithPace(undefined);
      });

      test("なしと書くこと", () => {
        expect(lines).toContain("ペース: なし");
      });
    });
  });
});
