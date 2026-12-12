import { generateRecordId } from "../../domain/record-id";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { deleteDishWrite } from "../../dish/http/testing/delete-dish-write";
import { reestimateRenamedDish } from "../../dish/http/testing/reestimate-renamed-dish";
import { updateDishWrite } from "../../dish/http/testing/update-dish-write";
import { countEstimations } from "../../estimation/http/testing/count-estimations";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { recordEstimatedMeal } from "../../estimation/http/testing/record-estimated-meal";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites, type PushResults } from "../../http/sync-routes/testing/push-sync-writes";
import { enableUsageEventSending } from "../../http/sync-routes/testing/enable-usage-event-sending";
import { signInTestAccount } from "../../http/testing";
import { updateIngredientWrite } from "../../ingredient/http/testing/update-ingredient-write";
import {
  mockPostHogCaptureEndpointOk,
  readPostHogCapturedEvents,
} from "../../observability/testing";
import { createUsualDishMealWrite } from "./testing/create-usual-dish-meal-write";
import { deleteMealWrite } from "./testing/delete-meal-write";
import { beforeEach, describe, expect, test } from "vitest";

type Change = PullResult["changes"][number];

const kindsOfCopies = (
  changes: readonly Change[],
  write: ReturnType<typeof createUsualDishMealWrite>,
) => {
  const kindOf = (recordId: string) => changes.find((change) => change.recordId === recordId)?.kind;
  return {
    meal: kindOf(String(write.meal["id"])),
    dishes: write.dishes.map(({ dishId }) => kindOf(dishId)),
    ingredients: write.dishes.flatMap(({ ingredients }) =>
      ingredients.map(({ ingredientId }) => kindOf(ingredientId)),
    ),
  };
};

const deletedKindsOfCopies = (write: ReturnType<typeof createUsualDishMealWrite>) => ({
  meal: "meal_deletion",
  dishes: write.dishes.map(() => "dish_deletion"),
  ingredients: write.dishes.flatMap(({ ingredients }) =>
    ingredients.map(() => "ingredient_deletion"),
  ),
});

const pullChanges = async (sessionToken: string): Promise<Change[]> =>
  (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes;

const requireRecord = (changes: readonly Change[], kind: string, recordId: string) => {
  const found = changes.find((change) => change.kind === kind && change.recordId === recordId);
  if (found === undefined) {
    throw new Error(`${kind} の ${recordId} が届いていない`);
  }
  return found.record;
};

// 写しは ID と親の ID と版を除いて元と同じ。料理の並びは選んだ順なので比べない
const withoutIdentity = ({
  id: _id,
  mealId: _mealId,
  dishId: _dishId,
  version: _version,
  positionInMeal: _positionInMeal,
  ...rest
}: Record<string, unknown>) => rest;

describe("いつもの料理から食事を作る書き込みの同期", () => {
  let accountId: string;
  let sessionToken: string;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    useFakeClock(Date.now() + 86_400_000);
    mockCreateEstimationProviderOk();
  });

  describe("推定できた食事の料理の量と材料の量を直してあるとき", () => {
    let source: Awaited<ReturnType<typeof recordEstimatedMeal>>;
    let oyakodon: { dishId: string; ingredientIds: string[] };
    let greenTea: { dishId: string; ingredientIds: string[] };
    beforeEach(async () => {
      source = await recordEstimatedMeal(accountId, sessionToken);
      oyakodon = {
        dishId: source.dishId("親子丼"),
        ingredientIds: [source.ingredientId("鶏もも肉"), source.ingredientId("ご飯")],
      };
      greenTea = { dishId: source.dishId("緑茶"), ingredientIds: [source.ingredientId("緑茶")] };
      const corrected = await pushSyncWrites(sessionToken, {
        writes: [
          updateDishWrite(oyakodon.dishId, {
            name: "親子丼",
            quantity: {
              value: 1.5,
              proportionedIngredients: [
                { ingredientId: source.ingredientId("鶏もも肉"), quantity: 120 },
                { ingredientId: source.ingredientId("ご飯"), quantity: 300 },
              ],
            },
          }),
          updateIngredientWrite(source.ingredientId("ご飯"), 250),
        ],
      });
      if (
        (await corrected.json<PushResults>()).results.some(({ result }) => result !== "applied")
      ) {
        throw new Error("元の料理と材料を直す書き込みが当たらなかった");
      }
    });

    describe("2品を選んで記録する書き込みを送ったとき", () => {
      let write: ReturnType<typeof createUsualDishMealWrite>;
      let estimationsBefore: Awaited<ReturnType<typeof countEstimations>>;
      let response: Response;
      beforeEach(async () => {
        estimationsBefore = await countEstimations(accountId);
        write = createUsualDishMealWrite([greenTea, oyakodon]);
        response = await pushSyncWrites(sessionToken, { writes: [write] });
      });

      test("当てたと返すこと", async () => {
        expect(await response.json()).toEqual({
          results: [{ writeId: write.id, result: "applied" }],
        });
      });

      test("取りに行くと、写真の無い、入口がいつもの料理の食事と、推定できたの推定の状態が届くこと", async () => {
        const changes = await pullChanges(sessionToken);
        const mealId = String(write.meal["id"]);
        expect({
          meal: requireRecord(changes, "meal", mealId),
          status: requireRecord(changes, "meal_estimation_status", mealId),
        }).toEqual({
          meal: {
            id: mealId,
            eatenAt: write.meal["eatenAt"],
            eatenAtUtcOffsetSeconds: 32_400,
            sentAt: write.meal["sentAt"],
            sentTimeZone: "Asia/Tokyo",
            entryMethod: "usual_dish",
            photos: [],
          },
          status: { mealId, status: "estimated" },
        });
      });

      test("取りに行くと、写しの料理と材料が、ID と親の ID と版を除いて元の今の値と同じで届くこと", async () => {
        const changes = await pullChanges(sessionToken);
        const contentsOf = (dishId: string, ingredientIds: readonly string[]) => ({
          dish: withoutIdentity(requireRecord(changes, "dish", dishId)),
          ingredients: ingredientIds.map((id) =>
            withoutIdentity(requireRecord(changes, "ingredient", id)),
          ),
        });
        expect(
          write.dishes.map(({ dishId, ingredients }) =>
            contentsOf(
              dishId,
              ingredients.map(({ ingredientId }) => ingredientId),
            ),
          ),
        ).toEqual(
          write.dishes.map(({ sourceDishId, ingredients }) =>
            contentsOf(
              sourceDishId,
              ingredients.map(({ sourceIngredientId }) => sourceIngredientId),
            ),
          ),
        );
      });

      test("取りに行くと、写しの料理が選んだ順に並んで届くこと", async () => {
        const changes = await pullChanges(sessionToken);
        expect(
          write.dishes.map(
            ({ dishId }) => requireRecord(changes, "dish", dishId)["positionInMeal"],
          ),
        ).toEqual([0, 1]);
      });

      test("推定の予定も推定も増えないこと", async () => {
        expect(await countEstimations(accountId)).toEqual(estimationsBefore);
      });

      describe("元の料理の量を直したとき", () => {
        beforeEach(async () => {
          await pushSyncWrites(sessionToken, {
            writes: [
              updateDishWrite(oyakodon.dishId, {
                name: "親子丼",
                quantity: {
                  value: 2,
                  proportionedIngredients: [
                    { ingredientId: source.ingredientId("鶏もも肉"), quantity: 160 },
                    { ingredientId: source.ingredientId("ご飯"), quantity: 333 },
                  ],
                },
              }),
            ],
          });
        });

        test("取りに行くと、写しの料理と材料の量は写したときのままであること", async () => {
          const changes = await pullChanges(sessionToken);
          const [, copiedOyakodon] = write.dishes;
          expect({
            dish: requireRecord(changes, "dish", String(copiedOyakodon?.dishId))["quantity"],
            ingredients: (copiedOyakodon?.ingredients ?? []).map(
              ({ ingredientId }) => requireRecord(changes, "ingredient", ingredientId)["quantity"],
            ),
          }).toEqual({ dish: 1.5, ingredients: [120, 250] });
        });
      });

      describe("写しの料理の量を直したとき", () => {
        let copiedOyakodon: (typeof write.dishes)[number];
        let corrected: PushResults;
        beforeEach(async () => {
          const [, second] = write.dishes;
          if (second === undefined) {
            throw new Error("親子丼の写しが無い");
          }
          copiedOyakodon = second;
          const [chicken, rice] = copiedOyakodon.ingredients;
          corrected = await (
            await pushSyncWrites(sessionToken, {
              writes: [
                updateDishWrite(copiedOyakodon.dishId, {
                  name: "親子丼",
                  quantity: {
                    value: 3,
                    proportionedIngredients: [
                      { ingredientId: String(chicken?.ingredientId), quantity: 240 },
                      { ingredientId: String(rice?.ingredientId), quantity: 500 },
                    ],
                  },
                }),
              ],
            })
          ).json<PushResults>();
        });

        test("当てたと返すこと", () => {
          expect(corrected.results.map(({ result }) => result)).toEqual(["applied"]);
        });

        test("取りに行くと、写しの料理が直した量で版が上がり、材料が比例した量で届くこと", async () => {
          const changes = await pullChanges(sessionToken);
          const dish = requireRecord(changes, "dish", copiedOyakodon.dishId);
          expect({
            dish: {
              quantity: dish["quantity"],
              quantitySource: dish["quantitySource"],
              version: dish["version"],
            },
            ingredients: copiedOyakodon.ingredients.map(({ ingredientId }) => {
              const ingredient = requireRecord(changes, "ingredient", ingredientId);
              return {
                quantity: ingredient["quantity"],
                quantitySource: ingredient["quantitySource"],
              };
            }),
          }).toEqual({
            dish: { quantity: 3, quantitySource: "corrected", version: 2 },
            ingredients: [
              { quantity: 240, quantitySource: "estimated" },
              { quantity: 500, quantitySource: "corrected" },
            ],
          });
        });
      });

      describe("写しの材料の量を直したとき", () => {
        let copiedChickenId: string;
        let copiedOyakodonId: string;
        beforeEach(async () => {
          const [, copiedOyakodon] = write.dishes;
          copiedOyakodonId = String(copiedOyakodon?.dishId);
          copiedChickenId = String(copiedOyakodon?.ingredients[0]?.ingredientId);
          await pushSyncWrites(sessionToken, {
            writes: [updateIngredientWrite(copiedChickenId, 100)],
          });
        });

        test("取りに行くと、材料が直した量で、料理の版が上がって届くこと", async () => {
          const changes = await pullChanges(sessionToken);
          const ingredient = requireRecord(changes, "ingredient", copiedChickenId);
          expect({
            quantity: ingredient["quantity"],
            quantitySource: ingredient["quantitySource"],
            dishVersion: requireRecord(changes, "dish", copiedOyakodonId)["version"],
          }).toEqual({ quantity: 100, quantitySource: "corrected", dishVersion: 2 });
        });
      });

      describe("写しの料理の名前を直して、推定し直しが当たったとき", () => {
        let copiedOyakodon: (typeof write.dishes)[number];
        let replacingIngredientIds: string[];
        beforeEach(async () => {
          const [, second] = write.dishes;
          if (second === undefined) {
            throw new Error("親子丼の写しが無い");
          }
          copiedOyakodon = second;
          await pushSyncWrites(sessionToken, {
            writes: [updateDishWrite(copiedOyakodon.dishId, { name: "カツ丼" })],
          });
          replacingIngredientIds = await reestimateRenamedDish(
            accountId,
            sessionToken,
            copiedOyakodon.dishId,
          );
        });

        test("取りに行くと、写した材料が消え、推定し直しの材料が届くこと", async () => {
          const changes = await pullChanges(sessionToken);
          const kindOf = (recordId: string) =>
            changes.find((change) => change.recordId === recordId)?.kind;
          expect({
            copied: copiedOyakodon.ingredients.map(({ ingredientId }) => kindOf(ingredientId)),
            replacing: replacingIngredientIds.map(kindOf),
          }).toEqual({
            copied: copiedOyakodon.ingredients.map(() => "ingredient_deletion"),
            replacing: replacingIngredientIds.map(() => "ingredient"),
          });
        });
      });

      describe("写しの食事を消したとき", () => {
        beforeEach(async () => {
          await pushSyncWrites(sessionToken, {
            writes: [deleteMealWrite(String(write.meal["id"]))],
          });
        });

        test("取りに行くと、写しの食事・料理・材料の削除が届くこと", async () => {
          const changes = await pullChanges(sessionToken);
          expect(kindsOfCopies(changes, write)).toEqual(deletedKindsOfCopies(write));
        });
      });

      describe("同じ食事を別の書き込みの ID で送ったとき", () => {
        let resent: PushResults;
        beforeEach(async () => {
          resent = await (
            await pushSyncWrites(sessionToken, {
              writes: [{ ...write, id: generateRecordId() }],
            })
          ).json<PushResults>();
        });

        test("重なりとして読み飛ばすこと", () => {
          expect(resent.results.map(({ result }) => result)).toEqual(["ignored_duplicate"]);
        });
      });
    });

    describe("元の料理を消してから、その料理を選んで記録する書き込みを送ったとき", () => {
      let write: ReturnType<typeof createUsualDishMealWrite>;
      let pushed: PushResults;
      beforeEach(async () => {
        await pushSyncWrites(sessionToken, { writes: [deleteDishWrite(greenTea.dishId)] });
        write = createUsualDishMealWrite([oyakodon, greenTea]);
        pushed = await (
          await pushSyncWrites(sessionToken, { writes: [write] })
        ).json<PushResults>();
      });

      test("元が変わったとして受け付けず、食事の削除を添えること", () => {
        expect(pushed.results).toEqual([
          {
            writeId: write.id,
            result: "rejected",
            rejectionReason: "source_changed",
            current: {
              status: "deleted",
              change: { kind: "meal_deletion", recordId: write.meal["id"], record: {} },
            },
          },
        ]);
      });

      test("取りに行くと、写しの食事・料理・材料の削除が届くこと", async () => {
        const changes = await pullChanges(sessionToken);
        expect(kindsOfCopies(changes, write)).toEqual(deletedKindsOfCopies(write));
      });

      describe("同じ食事を別の書き込みの ID で送り直したとき", () => {
        let resent: PushResults;
        beforeEach(async () => {
          resent = await (
            await pushSyncWrites(sessionToken, {
              writes: [{ ...write, id: generateRecordId() }],
            })
          ).json<PushResults>();
        });

        test("消した食事として読み飛ばすこと", () => {
          expect(resent.results.map(({ result }) => result)).toEqual(["ignored_tombstone"]);
        });
      });
    });

    describe("元の今の材料の一部だけを写す書き込みを送ったとき", () => {
      let pushed: PushResults;
      beforeEach(async () => {
        pushed = await (
          await pushSyncWrites(sessionToken, {
            writes: [
              createUsualDishMealWrite([
                { dishId: oyakodon.dishId, ingredientIds: oyakodon.ingredientIds.slice(0, 1) },
              ]),
            ],
          })
        ).json<PushResults>();
      });

      test("元が変わったとして受け付けないこと", () => {
        expect(pushed.results.map(({ rejectionReason }) => rejectionReason)).toEqual([
          "source_changed",
        ]);
      });
    });

    describe("元の料理の名前を直して、推定し直しを待っているあいだに記録する書き込みを送ったとき", () => {
      let pushed: PushResults;
      beforeEach(async () => {
        await pushSyncWrites(sessionToken, {
          writes: [updateDishWrite(oyakodon.dishId, { name: "カツ丼" })],
        });
        pushed = await (
          await pushSyncWrites(sessionToken, { writes: [createUsualDishMealWrite([oyakodon])] })
        ).json<PushResults>();
      });

      test("元が変わったとして受け付けないこと", () => {
        expect(pushed.results.map(({ rejectionReason }) => rejectionReason)).toEqual([
          "source_changed",
        ]);
      });
    });

    describe("料理を1つも選ばない書き込みを送ったとき", () => {
      let pushed: PushResults;
      beforeEach(async () => {
        pushed = await (
          await pushSyncWrites(sessionToken, { writes: [createUsualDishMealWrite([])] })
        ).json<PushResults>();
      });

      test("範囲の外として受け付けないこと", () => {
        expect(pushed.results.map(({ rejectionReason }) => rejectionReason)).toEqual([
          "out_of_range",
        ]);
      });
    });

    describe("20 品を選んで記録する書き込みを送ったとき", () => {
      let pushed: PushResults;
      beforeEach(async () => {
        pushed = await (
          await pushSyncWrites(sessionToken, {
            writes: [createUsualDishMealWrite(Array.from({ length: 20 }, () => greenTea))],
          })
        ).json<PushResults>();
      });

      test("当てたと返すこと", () => {
        expect(pushed.results.map(({ result }) => result)).toEqual(["applied"]);
      });
    });

    describe("21 品を選んで記録する書き込みを送ったとき", () => {
      let pushed: PushResults;
      beforeEach(async () => {
        pushed = await (
          await pushSyncWrites(sessionToken, {
            writes: [createUsualDishMealWrite(Array.from({ length: 21 }, () => greenTea))],
          })
        ).json<PushResults>();
      });

      test("範囲の外として受け付けないこと", () => {
        expect(pushed.results.map(({ rejectionReason }) => rejectionReason)).toEqual([
          "out_of_range",
        ]);
      });
    });

    describe("本番のサーバーで、2品を選んで記録する書き込みを送ったとき", () => {
      let fetchSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
      beforeEach(async () => {
        await enableUsageEventSending(accountId);
        fetchSpy = mockPostHogCaptureEndpointOk();
        const sentAt = Date.UTC(2026, 8, 30, 3, 0);
        await pushSyncWrites(sessionToken, {
          writes: [
            createUsualDishMealWrite([oyakodon, greenTea], {
              meal: { eatenAt: sentAt, sentAt },
            }),
          ],
        });
      });

      test("入口がいつもの料理で、料理の数を添えた、食事を受け取ったことを PostHog に送ること", () => {
        expect(readPostHogCapturedEvents(fetchSpy)).toEqual([
          {
            event: "meal_received",
            distinct_id: accountId,
            properties: {
              entry_method: "usual_dish",
              minutes_from_eaten_to_sent: 0,
              meal_count_of_day: 1,
              dish_count: 2,
              $geoip_disable: true,
            },
          },
        ]);
      });
    });
  });
});
