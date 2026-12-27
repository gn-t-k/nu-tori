import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { deleteDishWrite } from "../../dish/http/testing/delete-dish-write";
import { inspectDeletedContents } from "../../dish/http/testing/inspect-deleted-contents";
import { pullDishContents } from "../../dish/http/testing/pull-dish-contents";
import { updateDishWrite } from "../../dish/http/testing/update-dish-write";
import { generateRecordId } from "../../domain/record-id";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { readIdentifyDishesRequests } from "../../estimation/http/testing/read-identify-dishes-requests";
import { recordEstimatedMeal } from "../../estimation/http/testing/record-estimated-meal";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { enableUsageEventSending } from "../../http/sync-routes/testing/enable-usage-event-sending";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites, type PushResults } from "../../http/sync-routes/testing/push-sync-writes";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { signInTestAccount } from "../../http/testing";
import { createUsualDishMealWrite } from "../../meal/http/testing/create-usual-dish-meal-write";
import { deleteMealWrite } from "../../meal/http/testing/delete-meal-write";
import { mockPostHogCaptureEndpointOk } from "../../observability/testing";
import { deleteIngredientWrite } from "./testing/delete-ingredient-write";
import { enterIngredientWrite } from "./testing/enter-ingredient-write";
import { updateIngredientWrite } from "./testing/update-ingredient-write";

describe("材料を足す・消す・入れ替える書き込みの同期", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  let provider: ReturnType<typeof mockCreateEstimationProviderOk>;
  let mealId: string;
  let dishId: string;
  let greenTeaDishId: string;
  let greenTeaId: string;
  let chickenId: string;
  let riceId: string;
  let lastSequence: number;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    clock = useFakeClock(Date.now() + 86_400_000);
    provider = mockCreateEstimationProviderOk();
    const estimated = await recordEstimatedMeal(accountId, sessionToken);
    ({ mealId, lastSequence } = estimated);
    dishId = estimated.dishId("親子丼");
    greenTeaDishId = estimated.dishId("緑茶");
    greenTeaId = estimated.ingredientId("緑茶");
    chickenId = estimated.ingredientId("鶏もも肉");
    riceId = estimated.ingredientId("ご飯");
    clock.advance(1000);
  });

  const push = async (write: unknown) => {
    const { results } = await (
      await pushSyncWrites(sessionToken, { writes: [write] })
    ).json<PushResults>();
    const [result] = results;
    if (result === undefined) {
      throw new Error("送った書き込みの結果が無い");
    }
    return result;
  };
  const pushApplied = async (write: unknown) => {
    const result = await push(write);
    if (result.result !== "applied") {
      throw new Error(`書き込みが当たらなかった: ${JSON.stringify(result)}`);
    }
  };
  const rename = async (name: string) => {
    clock.advance(1000);
    await pushApplied(updateDishWrite(dishId, { name }));
    await runEstimationAlarm(accountId);
  };
  const pullChangesAfter = async (afterSequence: number) =>
    (await (await pullSyncChanges(sessionToken, { afterSequence })).json<PullResult>()).changes;
  const enterAndReadIngredients = async (fields: Parameters<typeof enterIngredientWrite>[1]) => {
    const { result, rejectionReason } = await push(enterIngredientWrite(dishId, fields));
    return { result, rejectionReason, ingredients: await readIngredientNames() };
  };
  const readContents = () => pullDishContents(sessionToken, dishId);
  const readIngredientNames = async () =>
    (await readContents()).ingredients.map(({ name }) => name);

  describe("今の材料ぜんぶを、数字を入れた材料1つに入れ替える書き込みを送ったとき", () => {
    let enteredId: string;
    beforeEach(async () => {
      enteredId = generateRecordId();
      await pushApplied(
        enterIngredientWrite(dishId, {
          ingredientId: enteredId,
          name: "親子丼",
          quantity: 1,
          unit: "杯",
          nutrients: { energy_kcal: 720, protein_g: 30 },
          positionInDish: 0,
          replacedIngredientIds: [chickenId, riceId],
        }),
      );
    });

    test("ほかの端末に、版の上がった料理、前の材料の削除の印、入れた材料が届くこと", async () => {
      const changes = await pullChangesAfter(lastSequence);
      expect({
        dishVersion: changes.find(({ kind }) => kind === "dish")?.record["version"],
        deletedIds: changes
          .filter(({ kind }) => kind === "ingredient_deletion")
          .map(({ recordId }) => recordId)
          .toSorted(),
        ingredients: changes
          .filter(({ kind }) => kind === "ingredient")
          .map(({ record }) => record),
      }).toEqual({
        dishVersion: 2,
        deletedIds: [chickenId, riceId].toSorted(),
        ingredients: [
          {
            id: enteredId,
            dishId,
            name: "親子丼",
            quantity: 1,
            unit: "杯",
            quantitySource: "corrected",
            edibleGramsPerUnit: 1,
            positionInDish: 0,
            nutrientSource: { type: "nutrition_label", labelBasisGrams: 1 },
            nutrients: { energy_kcal: 720, protein_g: 30 },
            addedByUser: true,
            nutrientsEntered: true,
          },
        ],
      });
    });

    test("前の材料の中身を残さないこと", async () => {
      const { leftoverRowsByTable, contentCounts, foreignKeyViolations } =
        await inspectDeletedContents(accountId, {
          mealIds: [],
          dishIds: [],
          ingredientIds: [chickenId, riceId],
        });
      expect({
        leftoverRowsByTable,
        ingredients: contentCounts.ingredients,
        ingredientNutrients: contentCounts.ingredientNutrients,
        foreignKeyViolations,
      }).toEqual({
        leftoverRowsByTable: {},
        ingredients: 0,
        ingredientNutrients: 0,
        foreignKeyViolations: [],
      });
    });

    test("推定しないこと", async () => {
      await runEstimationAlarm(accountId);
      expect(readIdentifyDishesRequests(provider)).toHaveLength(1);
    });

    test("料理の名前を直しても、推定し直さず、入れた材料が残ること", async () => {
      await rename("特製親子丼");
      expect({
        requestCount: readIdentifyDishesRequests(provider).length,
        ingredients: await readIngredientNames(),
      }).toEqual({ requestCount: 1, ingredients: ["親子丼"] });
    });

    test("料理の量を半分に直すと、入れた材料の量も半分になること", async () => {
      await pushApplied(
        updateDishWrite(dishId, {
          name: "親子丼",
          quantity: {
            value: 0.5,
            proportionedIngredients: [{ ingredientId: enteredId, quantity: 0.5 }],
          },
        }),
      );
      const { dish, ingredients } = await readContents();
      expect({
        version: dish?.["version"],
        ingredients: ingredients.map(({ quantity, nutrientSource }) => ({
          quantity,
          nutrientSource,
        })),
      }).toEqual({
        version: 3,
        ingredients: [
          { quantity: 0.5, nutrientSource: { type: "nutrition_label", labelBasisGrams: 1 } },
        ],
      });
    });

    test("いつもの料理として写すと、入れた値を引き継ぎ、写しの名前を直しても推定し直さないこと", async () => {
      const write = createUsualDishMealWrite([{ dishId, ingredientIds: [enteredId] }]);
      await pushApplied(write);
      const copiedDishId = write.dishes[0]?.dishId ?? "";
      clock.advance(1000);
      await pushApplied(updateDishWrite(copiedDishId, { name: "いつもの親子丼" }));
      await runEstimationAlarm(accountId);
      const { ingredients } = await pullDishContents(sessionToken, copiedDishId);
      expect({
        requestCount: readIdentifyDishesRequests(provider).length,
        ingredients: ingredients.map(({ nutrients, nutrientsEntered, addedByUser }) => ({
          nutrients,
          nutrientsEntered,
          addedByUser,
        })),
      }).toEqual({
        requestCount: 1,
        ingredients: [
          {
            nutrients: { energy_kcal: 720, protein_g: 30 },
            nutrientsEntered: true,
            addedByUser: undefined,
          },
        ],
      });
    });

    test("同じ材料をもう一度送ると、重なりとして読み飛ばすこと", async () => {
      expect((await push(enterIngredientWrite(dishId, { ingredientId: enteredId }))).result).toBe(
        "ignored_duplicate",
      );
    });

    test("届くのが遅れた、前の材料を消す書き込みと足す書き込みを、消えたものとして読み飛ばすこと", async () => {
      expect([
        (await push(deleteIngredientWrite(chickenId))).result,
        (await push(enterIngredientWrite(dishId, { ingredientId: riceId }))).result,
      ]).toEqual(["ignored_tombstone", "ignored_tombstone"]);
    });
  });

  describe("数字を入れた材料を足す書き込みを送ったとき", () => {
    let enteredId: string;
    beforeEach(async () => {
      enteredId = generateRecordId();
      await pushApplied(enterIngredientWrite(dishId, { ingredientId: enteredId }));
    });

    test("ほかの材料を残したまま足し、料理の版を上げること", async () => {
      const { dish, ingredients } = await readContents();
      expect({
        version: dish?.["version"],
        ingredients: ingredients.map(({ name, addedByUser }) => ({ name, addedByUser })),
      }).toEqual({
        version: 2,
        ingredients: [
          { name: "鶏もも肉", addedByUser: undefined },
          { name: "ご飯", addedByUser: undefined },
          { name: "ドレッシング", addedByUser: true },
        ],
      });
    });

    test("推定せず、推定の回数を使わないこと", async () => {
      await runEstimationAlarm(accountId);
      expect(await readRows(accountId, "SELECT id FROM estimations")).toHaveLength(1);
    });

    test("料理の名前を直すと、足した材料を答えに含めないよう渡し、足した材料を残してほかを代えること", async () => {
      await rename("カツ丼");
      const { dish, ingredients } = await readContents();
      const target = readIdentifyDishesRequests(provider).at(-1)?.target;
      expect({
        separatelyRecorded:
          target?.type === "dish" ? target.dish.separatelyRecordedIngredients : undefined,
        corrected: target?.type === "dish" ? target.dish.correctedIngredients : undefined,
        version: dish?.["version"],
        names: new Set(ingredients.map(({ name }) => name)),
        keptIds: ingredients
          .map(({ id }) => id)
          .filter((id) => [chickenId, riceId, enteredId].includes(String(id))),
      }).toEqual({
        separatelyRecorded: [{ name: "ドレッシング", quantity: 15, unit: "g" }],
        corrected: [],
        version: 4,
        names: new Set(["ご飯", "ドレッシング", "鶏もも肉"]),
        keptIds: [enteredId],
      });
    });

    test("足した材料だけになるまで消した料理の名前を直しても、推定し直さないこと", async () => {
      await pushApplied(deleteIngredientWrite(chickenId));
      await pushApplied(deleteIngredientWrite(riceId));
      await rename("サラダ");
      expect({
        requestCount: readIdentifyDishesRequests(provider).length,
        ingredients: await readIngredientNames(),
      }).toEqual({ requestCount: 1, ingredients: ["ドレッシング"] });
    });

    test("量を直して消しても、料理の版が前より大きくなり、足した材料の中身が残らないこと", async () => {
      await pushApplied(updateIngredientWrite(enteredId, 30));
      const before = await readContents();
      await pushApplied(deleteIngredientWrite(enteredId));
      const after = await readContents();
      const inspected = await inspectDeletedContents(accountId, {
        mealIds: [],
        dishIds: [],
        ingredientIds: [enteredId],
      });
      expect({
        versions: [before.dish?.["version"], after.dish?.["version"]],
        leftoverRowsByTable: inspected.leftoverRowsByTable,
        added: await readRows(accountId, "SELECT * FROM added_ingredients"),
        entered: await readRows(accountId, "SELECT * FROM entered_nutrient_ingredients"),
      }).toEqual({
        versions: [3, 4],
        leftoverRowsByTable: { dish_ingredient_edits: 1 },
        added: [],
        entered: [],
      });
    });

    test("料理を消すと、足した材料の削除の印が届き、中身が残らないこと", async () => {
      await pushApplied(deleteDishWrite(dishId));
      const inspected = await inspectDeletedContents(accountId, {
        mealIds: [],
        dishIds: [dishId],
        ingredientIds: [chickenId, riceId, enteredId],
      });
      expect({
        deletedIds: (await pullChangesAfter(lastSequence))
          .filter(({ kind }) => kind === "ingredient_deletion")
          .map(({ recordId }) => recordId)
          .toSorted(),
        leftoverRowsByTable: inspected.leftoverRowsByTable,
        ingredients: inspected.contentCounts.ingredients,
        foreignKeyViolations: inspected.foreignKeyViolations,
      }).toEqual({
        deletedIds: [chickenId, riceId, enteredId].toSorted(),
        leftoverRowsByTable: {},
        ingredients: 0,
        foreignKeyViolations: [],
      });
    });

    test("食事を消すと、足した材料の中身が残らないこと", async () => {
      await pushApplied(deleteIngredientWrite(chickenId));
      await pushApplied(deleteMealWrite(mealId));
      const inspected = await inspectDeletedContents(accountId, {
        mealIds: [mealId],
        dishIds: [dishId, greenTeaDishId],
        ingredientIds: [chickenId, riceId, enteredId],
      });
      expect({
        leftoverRowsByTable: inspected.leftoverRowsByTable,
        ingredients: inspected.contentCounts.ingredients,
        edits: await readRows(accountId, "SELECT * FROM dish_ingredient_edits"),
        foreignKeyViolations: inspected.foreignKeyViolations,
      }).toEqual({ leftoverRowsByTable: {}, ingredients: 0, edits: [], foreignKeyViolations: [] });
    });
  });

  describe("推定した材料の量を直してから、その材料を消す書き込みを送ったとき", () => {
    let versionBefore: unknown;
    beforeEach(async () => {
      await pushApplied(updateIngredientWrite(chickenId, 100));
      await pushApplied(updateIngredientWrite(chickenId, 120));
      versionBefore = (await readContents()).dish?.["version"];
      await pushApplied(deleteIngredientWrite(chickenId));
    });

    test("ほかの材料を残して消し、料理の版を1つ上げること", async () => {
      const { dish, ingredients } = await readContents();
      expect({
        versions: [versionBefore, dish?.["version"]],
        ingredients: ingredients.map(({ name }) => name),
      }).toEqual({ versions: [3, 4], ingredients: ["ご飯"] });
    });

    test("版を上げた控えだけを残し、材料の中身を残さないこと", async () => {
      const { leftoverRowsByTable, contentCounts } = await inspectDeletedContents(accountId, {
        mealIds: [],
        dishIds: [],
        ingredientIds: [chickenId],
      });
      expect({ leftoverRowsByTable, ingredients: contentCounts.ingredients }).toEqual({
        leftoverRowsByTable: { dish_ingredient_edits: 1 },
        ingredients: 0,
      });
    });

    test("もう一度消すと、消えたものとして読み飛ばすこと", async () => {
      expect((await push(deleteIngredientWrite(chickenId))).result).toBe("ignored_tombstone");
    });

    test("残った最後の材料を消す書き込みを、最後の材料として受け付けず、今の値を添えること", async () => {
      const result = await push(deleteIngredientWrite(riceId));
      expect({
        result: result.result,
        rejectionReason: result.rejectionReason,
        name: result.current?.change?.record["name"],
      }).toEqual({ result: "rejected", rejectionReason: "last_ingredient", name: "ご飯" });
    });
  });

  describe("今の材料と違う組を入れ替える書き込みを送ったとき", () => {
    let sequenceBefore: number;
    let result: PushResults["results"][number];
    beforeEach(async () => {
      await pushApplied(deleteIngredientWrite(chickenId));
      sequenceBefore = Math.max(...(await pullChangesAfter(0)).map(({ sequence }) => sequence));
      result = await push(
        enterIngredientWrite(dishId, { replacedIngredientIds: [chickenId, riceId] }),
      );
    });

    test("材料が置き換わったとして受け付けず、今もある材料の今の値を取りに行けること", async () => {
      expect({
        result: result.result,
        rejectionReason: result.rejectionReason,
        redelivered: (await pullChangesAfter(sequenceBefore)).map(({ kind, recordId }) => ({
          kind,
          recordId,
        })),
      }).toEqual({
        result: "rejected",
        rejectionReason: "ingredients_replaced",
        redelivered: [{ kind: "ingredient", recordId: riceId }],
      });
    });
  });

  describe("受け付けられない材料を足す書き込みを送ったとき", () => {
    test("名前が空白だけなら、範囲の外として受け付けないこと", async () => {
      expect(await enterAndReadIngredients({ name: " " })).toEqual(outOfRange);
    });

    test("名前が101文字なら、範囲の外として受け付けないこと", async () => {
      expect(await enterAndReadIngredients({ name: "あ".repeat(101) })).toEqual(outOfRange);
    });

    test("単位が空白だけなら、範囲の外として受け付けないこと", async () => {
      expect(await enterAndReadIngredients({ unit: " " })).toEqual(outOfRange);
    });

    test("量が0なら、範囲の外として受け付けないこと", async () => {
      expect(await enterAndReadIngredients({ quantity: 0 })).toEqual(outOfRange);
    });

    test("栄養が1つも無いなら、範囲の外として受け付けないこと", async () => {
      expect(await enterAndReadIngredients({ nutrients: {} })).toEqual(outOfRange);
    });

    test("栄養が負なら、範囲の外として受け付けないこと", async () => {
      expect(await enterAndReadIngredients({ nutrients: { energy_kcal: -1 } })).toEqual(outOfRange);
    });

    test("知らない栄養の名前があるなら、範囲の外として受け付けないこと", async () => {
      expect(await enterAndReadIngredients({ nutrients: { joy: 1 } })).toEqual(outOfRange);
    });
  });

  describe("断られた材料を足す書き込みのあとに、その材料を消す書き込みを送ったとき", () => {
    let ingredientId: string;
    let result: PushResults["results"][number];
    beforeEach(async () => {
      const refused = enterIngredientWrite(dishId, { quantity: 0 });
      ({ ingredientId } = refused);
      await push(refused);
      result = await push(deleteIngredientWrite(ingredientId));
    });

    test("受け付けなかったと返さず、あとから足しても生き返らせないこと", async () => {
      expect([
        result.result,
        (await push(enterIngredientWrite(dishId, { ingredientId }))).result,
      ]).toEqual(["ignored_tombstone", "ignored_tombstone"]);
    });
  });

  describe("無い料理や消した料理に材料を足す書き込みを送ったとき", () => {
    test("無い料理なら、記録が無いとして受け付けないこと", async () => {
      expect(await push(enterIngredientWrite(generateRecordId()))).toMatchObject({
        result: "rejected",
        rejectionReason: "record_not_found",
      });
    });

    test("消した料理なら、材料に削除の印を付けて読み飛ばすこと", async () => {
      await pushApplied(deleteDishWrite(dishId));
      const write = enterIngredientWrite(dishId);
      const { result } = await push(write);
      expect({
        result,
        deletions: await readRows(
          accountId,
          `SELECT count(*) AS total FROM ingredient_deletions WHERE ingredient_id = '${write.ingredientId}'`,
        ),
      }).toEqual({ result: "ignored_tombstone", deletions: [{ total: 1 }] });
    });
  });

  describe("推定し直しを待っている料理の材料を、足す・入れ替える・消す書き込みを送ったとき", () => {
    beforeEach(async () => {
      await pushApplied(updateDishWrite(dishId, { name: "カツ丼" }));
    });

    test("推定を待っているとして受け付けないこと", async () => {
      expect(
        [
          await push(enterIngredientWrite(dishId)),
          await push(enterIngredientWrite(dishId, { replacedIngredientIds: [chickenId, riceId] })),
          await push(deleteIngredientWrite(chickenId)),
        ].map(({ rejectionReason }) => rejectionReason),
      ).toEqual(["awaiting_estimation", "awaiting_estimation", "awaiting_estimation"]);
    });
  });

  describe("名前を直して推定できなくなった、材料の無い料理に、数字を入れた材料を足したとき", () => {
    beforeEach(async () => {
      mockCreateEstimationProviderOk({ identifiedDishes: { dishes: [] } });
      await rename("謎の料理");
      const { status } = await readContents();
      if (status?.["status"] !== "no_dishes") {
        throw new Error(`料理なしの状態になっていない: ${JSON.stringify(status)}`);
      }
      clock.advance(1000);
      await pushApplied(enterIngredientWrite(dishId));
    });

    test("足した材料だけの料理になり、推定の状態が推定できたになること", async () => {
      expect({
        ingredients: await readIngredientNames(),
        status: (await readContents()).status,
      }).toEqual({ ingredients: ["ドレッシング"], status: { dishId, status: "estimated" } });
    });

    test("料理の名前を直しても、推定し直さないこと", async () => {
      await rename("ドレッシング");
      expect((await readContents()).status?.["status"]).toBe("estimated");
    });
  });

  describe("本番のサーバーで、材料が表示の1つの料理に数字を入れ替えたとき", () => {
    let captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
    beforeEach(async () => {
      await enableUsageEventSending(accountId);
      captureSpy = mockPostHogCaptureEndpointOk();
      await pushApplied(
        enterIngredientWrite(greenTeaDishId, {
          name: "ひみつの緑茶",
          nutrients: { energy_kcal: 4321 },
          replacedIngredientIds: [greenTeaId],
        }),
      );
    });

    test("PostHog に、入れた名前と栄養の値を送らないこと", () => {
      expect(JSON.stringify(captureSpy.mock.calls)).not.toMatch(/ひみつ|4321/);
    });
  });
});

const outOfRange = {
  result: "rejected",
  rejectionReason: "out_of_range",
  ingredients: ["鶏もも肉", "ご飯"],
};
