import { generateRecordId } from "../../domain/record-id";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { signInTestAccount } from "../../http/testing";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { withoutAccountWideChanges } from "../../http/sync-routes/testing/without-account-wide-changes";
import { pushSyncWrites, type PushResults } from "../../http/sync-routes/testing/push-sync-writes";
import { enableUsageEventSending } from "../../http/sync-routes/testing/enable-usage-event-sending";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import {
  mockPostHogCaptureEndpointOk,
  readPostHogCapturedEvents,
} from "../../observability/testing";
import { createWeightRecordWrite } from "../../weight-record/http/testing/create-weight-record-write";
import { inspectDeletedContents } from "../../dish/http/testing/inspect-deleted-contents";
import { recordMealWithCorrectedDish } from "../../dish/http/testing/record-meal-with-corrected-dish";
import { countEstimations } from "../../estimation/http/testing/count-estimations";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { recordPhotographedMeal } from "../../estimation/http/testing/record-photographed-meal";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { mockCreateConversationProviderOk } from "../../reply/durable-object/create-conversation-provider/create-conversation-provider.mock";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";
import { resendSentTextAsConversationWrite } from "../../sent-text/http/testing/resend-sent-text-as-conversation-write";
import { createMealWrite } from "./testing/create-meal-write";
import { deleteMealWrite } from "./testing/delete-meal-write";
import { updateMealWrite } from "./testing/update-meal-write";
import { beforeEach, describe, expect, test, vi } from "vitest";

describe("食事の同期", () => {
  let accountId: string;
  let sessionToken: string;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
  });

  describe("食事を作る書き込みを送ったとき", () => {
    let write: ReturnType<typeof createMealWrite>;
    let mealId: string;
    let photoIds: string[];
    let response: Response;
    beforeEach(async () => {
      mealId = generateRecordId();
      photoIds = [generateRecordId(), generateRecordId()];
      write = createMealWrite({
        meal: {
          id: mealId,
          eatenAt: 1_790_000_000_000,
          eatenAtUtcOffsetSeconds: 19_800,
          sentAt: 1_790_000_600_000,
          sentTimeZone: "Asia/Tokyo",
          entryMethod: "picked",
          photos: photoIds.map((id) => ({ id })),
        },
      });
      response = await pushSyncWrites(sessionToken, { writes: [write] });
    });

    test("当てたと書き込みごとの結果を返すこと", async () => {
      expect({ status: response.status, body: await response.json() }).toEqual({
        status: 200,
        body: { results: [{ writeId: write.id, result: "applied" }] },
      });
    });

    test("取りに行くと、端末が送った値のまま食事と、写真を待っている推定の状態が返ること", async () => {
      const pulled = await (await pullSyncChanges(sessionToken)).json<PullResult>();
      expect(withoutAccountWideChanges(pulled.changes)).toEqual([
        {
          sequence: expect.any(Number),
          kind: "meal",
          recordId: mealId,
          record: {
            id: mealId,
            eatenAt: 1_790_000_000_000,
            eatenAtUtcOffsetSeconds: 19_800,
            sentAt: 1_790_000_600_000,
            sentTimeZone: "Asia/Tokyo",
            entryMethod: "picked",
            photos: photoIds.map((id) => ({ id })),
          },
        },
        {
          sequence: expect.any(Number),
          kind: "meal_estimation_status",
          recordId: mealId,
          record: { mealId, status: "awaiting_photos" },
        },
      ]);
    });
  });

  describe("文を添えた食事を作る書き込みを送ったとき", () => {
    let mealId: string;
    let sentTextId: string;
    let write: ReturnType<typeof createMealWrite>;
    let conversationSpy: ReturnType<typeof mockCreateConversationProviderOk>;
    beforeEach(async () => {
      conversationSpy = mockCreateConversationProviderOk();
      mealId = generateRecordId();
      sentTextId = generateRecordId();
      write = createMealWrite({
        meal: { id: mealId },
        sentText: { id: sentTextId, body: " ご飯は半分残した\n" },
      });
      await pushSyncWrites(sessionToken, { writes: [write] });
    });

    test("取りに行くと、送った文章につながる食事と、食事と読み分け済みの、端末が送ったままの文章が返ること", async () => {
      const pulled = await (await pullSyncChanges(sessionToken)).json<PullResult>();
      const recordOf = (name: string) => pulled.changes.find(({ kind }) => kind === name)?.record;
      expect({
        meal: recordOf("meal"),
        sentText: recordOf("sent_text"),
        status: recordOf("sent_text_status"),
      }).toEqual({
        meal: { ...write.meal, sentTextId },
        sentText: {
          id: sentTextId,
          body: " ご飯は半分残した\n",
          sentAt: write.meal["sentAt"],
          timeZone: write.meal["sentTimeZone"],
          photos: [],
        },
        status: { sentTextId, classification: "meal", replyStatus: "none" },
      });
    });

    test("文章を AI で読み分けないこと", async () => {
      await runEstimationAlarm(accountId);
      const calls = conversationSpy.mock.results.flatMap(
        ({ value }) => vi.mocked(value.classifySentText).mock.calls,
      );
      expect(calls).toEqual([]);
    });

    test("会話として送り直しても受け付けず、食事を残すこと", async () => {
      const pushed = await pushSyncWrites(sessionToken, {
        writes: [resendSentTextAsConversationWrite(sentTextId)],
      });
      const pulled = await (await pullSyncChanges(sessionToken)).json<PullResult>();
      expect({
        reason: (await pushed.json<PushResults>()).results[0]?.rejectionReason,
        meals: pulled.changes.filter(({ kind }) => kind === "meal").map(({ recordId }) => recordId),
      }).toEqual({ reason: "not_classified_as_meal", meals: [mealId] });
    });

    describe("同じ文章の ID を、別の食事に添えたとき", () => {
      let attachCaption: (overrides: {
        meal?: Record<string, unknown>;
        body?: string;
      }) => Promise<string | undefined>;
      beforeEach(() => {
        attachCaption = async ({ meal, body = " ご飯は半分残した\n" }) => {
          const { sentAt, sentTimeZone } = write.meal;
          const pushed = await pushSyncWrites(sessionToken, {
            writes: [
              createMealWrite({
                meal: { sentAt, sentTimeZone, ...meal },
                sentText: { id: sentTextId, body },
              }),
            ],
          });
          return (await pushed.json<PushResults>()).results[0]?.rejectionReason;
        };
      });

      test("本文が違えば、受け付けないこと", async () => {
        expect(await attachCaption({ body: "味噌汁は飲んだ" })).toBe("sent_text_already_used");
      });

      test("送った時刻が違えば、受け付けないこと", async () => {
        expect(await attachCaption({ meal: { sentAt: 1_790_000_000_000 } })).toBe(
          "sent_text_already_used",
        );
      });

      test("タイムゾーンが違えば、受け付けないこと", async () => {
        expect(await attachCaption({ meal: { sentTimeZone: "Asia/Seoul" } })).toBe(
          "sent_text_already_used",
        );
      });
    });
  });

  describe("写真が2つの食事に分かれ、どちらにも同じ文を添えたとき", () => {
    let sentAt: number;
    let sentText: { id: string; body: string };
    let mealIds: string[];
    let writes: ReturnType<typeof createMealWrite>[];
    let pullTextAndMeals: () => Promise<unknown>;
    beforeEach(() => {
      sentAt = 1_790_000_000_000;
      sentText = { id: generateRecordId(), body: "朝のパンは半分残した" };
      mealIds = [generateRecordId(), generateRecordId()];
      writes = mealIds.map((id) => createMealWrite({ meal: { id, sentAt }, sentText }));
      pullTextAndMeals = async () => {
        const { changes } = await (await pullSyncChanges(sessionToken)).json<PullResult>();
        const recordsOf = (name: string) =>
          changes.filter(({ kind }) => kind === name).map(({ record }) => record);
        return {
          sentTexts: recordsOf("sent_text"),
          statuses: recordsOf("sent_text_status"),
          meals: recordsOf("meal").map(({ id, sentTextId }) => ({ id, sentTextId })),
        };
      };
    });

    const linkedTo = (ids: readonly (string | undefined)[]) => ({
      sentTexts: [{ ...sentText, sentAt, timeZone: "Asia/Tokyo", photos: [] }],
      statuses: [{ sentTextId: sentText.id, classification: "meal", replyStatus: "none" }],
      meals: ids.map((id) => ({ id, sentTextId: sentText.id })),
    });

    test("1回の要求で送ると、1つの文章に両方の食事がつながること", async () => {
      const pushed = await pushSyncWrites(sessionToken, { writes });
      expect((await pushed.json<PushResults>()).results.map(({ result }) => result)).toEqual([
        "applied",
        "applied",
      ]);
      expect(await pullTextAndMeals()).toEqual(linkedTo(mealIds));
    });

    test("2回の要求に分かれて届いても、1つの文章に両方の食事がつながること", async () => {
      for (const write of writes) {
        await pushSyncWrites(sessionToken, { writes: [write] });
      }
      expect(await pullTextAndMeals()).toEqual(linkedTo(mealIds));
    });

    test("先の食事を受け付けなくても、あとの食事に文章がつながること", async () => {
      const rejected = createMealWrite({ meal: { sentAt, photos: [] }, sentText });
      const pushed = await pushSyncWrites(sessionToken, {
        writes: [rejected, ...writes.slice(1)],
      });
      expect((await pushed.json<PushResults>()).results.map(({ result }) => result)).toEqual([
        "rejected",
        "applied",
      ]);
      expect(await pullTextAndMeals()).toEqual(linkedTo(mealIds.slice(1)));
    });

    test("先の食事を消したあとに届いた食事にも、文章がつながること", async () => {
      await pushSyncWrites(sessionToken, { writes: writes.slice(0, 1) });
      await pushSyncWrites(sessionToken, {
        writes: mealIds.slice(0, 1).map((id) => deleteMealWrite(id)),
      });
      await pushSyncWrites(sessionToken, { writes: writes.slice(1) });
      expect(await pullTextAndMeals()).toEqual(linkedTo(mealIds.slice(1)));
    });

    test("同じ書き込みと、同じ食事の別の書き込みが届き直しても、食事を増やさないこと", async () => {
      await pushSyncWrites(sessionToken, { writes });
      const pushed = await pushSyncWrites(sessionToken, {
        writes: [...writes, ...writes.map((write) => ({ ...write, id: generateRecordId() }))],
      });
      expect((await pushed.json<PushResults>()).results.map(({ result }) => result)).toEqual([
        "applied",
        "applied",
        "ignored_duplicate",
        "ignored_duplicate",
      ]);
      expect(await pullTextAndMeals()).toEqual(linkedTo(mealIds));
    });

    test("会話として送り直しても受け付けず、どちらの食事も残すこと", async () => {
      await pushSyncWrites(sessionToken, { writes });
      const pushed = await pushSyncWrites(sessionToken, {
        writes: [resendSentTextAsConversationWrite(sentText.id)],
      });
      expect((await pushed.json<PushResults>()).results[0]?.rejectionReason).toBe(
        "not_classified_as_meal",
      );
      expect(await pullTextAndMeals()).toEqual(linkedTo(mealIds));
    });
  });

  describe("文章だけで送った文の ID を、同じ中身のまま写真の食事に添えたとき", () => {
    let sentTextWrite: ReturnType<typeof createSentTextWrite>;
    let attachToMeal: () => Promise<string | undefined>;
    beforeEach(() => {
      useFakeClock(Date.now() + 86_400_000);
      const sentText = { id: generateRecordId(), body: "昼に親子丼を食べた" };
      sentTextWrite = createSentTextWrite({ sentText });
      attachToMeal = async () => {
        const pushed = await pushSyncWrites(sessionToken, {
          writes: [
            createMealWrite({ meal: { sentAt: sentTextWrite.sentText["sentAt"] }, sentText }),
          ],
        });
        return (await pushed.json<PushResults>()).results[0]?.rejectionReason;
      };
    });

    test("まだ読み分けていない文章なら、受け付けないこと", async () => {
      await pushSyncWrites(sessionToken, { writes: [sentTextWrite] });
      expect(await attachToMeal()).toBe("sent_text_already_used");
    });

    describe("会話として読み分けていたとき", () => {
      beforeEach(async () => {
        mockCreateConversationProviderOk({ classification: "conversation" });
        await pushSyncWrites(sessionToken, { writes: [sentTextWrite] });
        await runEstimationAlarm(accountId);
      });

      test("受け付けないこと", async () => {
        expect(await attachToMeal()).toBe("sent_text_already_used");
      });
    });

    describe("文章の食事になっていたとき", () => {
      beforeEach(async () => {
        mockCreateConversationProviderOk({ classification: "meal" });
        mockCreateEstimationProviderOk();
        await pushSyncWrites(sessionToken, { writes: [sentTextWrite] });
        await runEstimationAlarm(accountId);
      });

      test("受け付けないこと", async () => {
        expect(await attachToMeal()).toBe("sent_text_already_used");
      });
    });
  });

  describe("食事がすでにあるとき", () => {
    let existing: ReturnType<typeof createMealWrite>;
    let mealId: string;
    let photoId: string;
    beforeEach(async () => {
      mealId = generateRecordId();
      photoId = generateRecordId();
      existing = createMealWrite({ meal: { id: mealId, photos: [{ id: photoId }] } });
      await pushSyncWrites(sessionToken, { writes: [existing] });
    });

    describe("別の書き込みの ID で、同じ ID の食事の作る書き込みを送ったとき", () => {
      let response: Response;
      beforeEach(async () => {
        response = await pushSyncWrites(sessionToken, {
          writes: [
            createMealWrite({
              meal: { id: mealId, entryMethod: "picked", photos: [{ id: generateRecordId() }] },
            }),
          ],
        });
      });

      test("捨てること", async () => {
        expect((await response.json<PushResults>()).results[0]?.result).toBe("ignored_duplicate");
      });

      test("値を変えないこと", async () => {
        const pulled = await (await pullSyncChanges(sessionToken)).json<PullResult>();
        expect(withoutAccountWideChanges(pulled.changes)[0]?.record).toEqual(existing.meal);
      });

      test("写真の削除の印を書かないこと", async () => {
        expect(await readRows(accountId, "SELECT * FROM meal_photo_deletions")).toEqual([]);
      });
    });

    describe("その食事の写真の ID と新しい写真の ID を持つ作る書き込みを、体重記録の書き込みと同じ要求で送ったとき", () => {
      let newPhotoId: string;
      let results: PushResults["results"];
      beforeEach(async () => {
        newPhotoId = generateRecordId();
        const response = await pushSyncWrites(sessionToken, {
          writes: [
            createMealWrite({ meal: { photos: [{ id: photoId }, { id: newPhotoId }] } }),
            createWeightRecordWrite(),
          ],
        });
        ({ results } = await response.json<PushResults>());
      });

      test("写真がもう使われているとして受け付けず、要求ごと戻さずにほかの書き込みを当てること", () => {
        expect(results.map(({ result, rejectionReason }) => ({ result, rejectionReason }))).toEqual(
          [
            { result: "rejected", rejectionReason: "photo_already_used" },
            { result: "applied", rejectionReason: undefined },
          ],
        );
      });

      test("宣言にも削除の印にもまだ無い写真の ID にだけ、写真の削除の印を書くこと", async () => {
        const rows = await readRows(accountId, "SELECT meal_photo_id FROM meal_photo_deletions");
        expect(rows).toEqual([{ meal_photo_id: newPhotoId }]);
      });
    });

    describe("同じ ID で、範囲の外の作る書き込みを送ったとき", () => {
      let response: Response;
      beforeEach(async () => {
        response = await pushSyncWrites(sessionToken, {
          writes: [createMealWrite({ meal: { id: mealId, photos: [] } })],
        });
      });

      test("範囲を確かめる前に、同じ ID の食事として捨てること", async () => {
        expect((await response.json<PushResults>()).results[0]?.result).toBe("ignored_duplicate");
      });
    });
  });

  describe("範囲の外の作る書き込みが受け付けられなかったとき", () => {
    let photoId: string;
    let response: Response;
    beforeEach(async () => {
      photoId = generateRecordId();
      response = await pushSyncWrites(sessionToken, {
        writes: [
          createMealWrite({
            meal: { eatenAtUtcOffsetSeconds: -43_260, photos: [{ id: photoId }] },
          }),
        ],
      });
    });

    test("食事が無いことを添えること", async () => {
      expect((await response.json<PushResults>()).results[0]?.current).toEqual({
        status: "absent",
      });
    });

    test("その写真の ID に写真の削除の印を書くこと", async () => {
      const rows = await readRows(accountId, "SELECT meal_photo_id FROM meal_photo_deletions");
      expect(rows).toEqual([{ meal_photo_id: photoId }]);
    });
  });

  describe("食事を消す書き込みを送ったとき", () => {
    let mealId: string;
    let photoIds: string[];
    let deletion: ReturnType<typeof deleteMealWrite>;
    let response: Response;
    let created: PullResult;
    beforeEach(async () => {
      mealId = generateRecordId();
      photoIds = [generateRecordId(), generateRecordId()];
      await pushSyncWrites(sessionToken, {
        writes: [createMealWrite({ meal: { id: mealId, photos: photoIds.map((id) => ({ id })) } })],
      });
      created = await (await pullSyncChanges(sessionToken)).json<PullResult>();
      deletion = deleteMealWrite(mealId);
      response = await pushSyncWrites(sessionToken, { writes: [deletion] });
    });

    test("消したと書き込みごとの結果を返すこと", async () => {
      expect({ status: response.status, body: await response.json() }).toEqual({
        status: 200,
        body: { results: [{ writeId: deletion.id, result: "applied" }] },
      });
    });

    test("前回の続きから取りに行くと、食事と推定の状態の削除の印が返ること", async () => {
      const pulled = await (
        await pullSyncChanges(sessionToken, { afterSequence: created.nextAfterSequence })
      ).json<PullResult>();
      expect(withoutAccountWideChanges(pulled.changes)).toEqual([
        { sequence: expect.any(Number), kind: "meal_deletion", recordId: mealId, record: {} },
        {
          sequence: expect.any(Number),
          kind: "meal_estimation_status_deletion",
          recordId: mealId,
          record: {},
        },
      ]);
    });

    test("食事と写真の宣言の行を消し、写真の削除の印を残すこと", async () => {
      const rows = await readRows(
        accountId,
        `SELECT
           (SELECT COUNT(*) FROM meals) AS meals,
           (SELECT COUNT(*) FROM meal_photos) AS meal_photos,
           (SELECT COUNT(*) FROM meal_deletions) AS meal_deletions,
           (SELECT group_concat(meal_photo_id) FROM (SELECT meal_photo_id FROM meal_photo_deletions ORDER BY meal_photo_id)) AS meal_photo_deletions`,
      );
      expect(rows).toEqual([
        {
          meals: 0,
          meal_photos: 0,
          meal_deletions: 1,
          meal_photo_deletions: photoIds.toSorted().join(","),
        },
      ]);
    });

    describe("同じ書き込みを送り直したとき", () => {
      beforeEach(async () => {
        response = await pushSyncWrites(sessionToken, { writes: [deletion] });
      });

      test("最初の結果を返すこと", async () => {
        expect((await response.json<PushResults>()).results).toEqual([
          { writeId: deletion.id, result: "applied" },
        ]);
      });
    });

    describe("別の書き込みで、同じ食事をもう一度消したとき", () => {
      let secondResponse: Response;
      let latest: PullResult;
      beforeEach(async () => {
        const afterFirstDeletion = await (await pullSyncChanges(sessionToken)).json<PullResult>();
        secondResponse = await pushSyncWrites(sessionToken, { writes: [deleteMealWrite(mealId)] });
        latest = await (
          await pullSyncChanges(sessionToken, {
            afterSequence: afterFirstDeletion.nextAfterSequence,
          })
        ).json<PullResult>();
      });

      test("捨てること", async () => {
        expect((await secondResponse.json<PushResults>()).results[0]?.result).toBe(
          "ignored_tombstone",
        );
      });

      test("食事の削除の印を、次に取りに行った端末に返し直すこと", () => {
        expect(latest.changes.map(({ kind, recordId: id }) => ({ kind, recordId: id }))).toEqual([
          { kind: "meal_deletion", recordId: mealId },
        ]);
      });
    });

    describe("消した食事の ID の作る書き込みを送ったとき", () => {
      let recreateResponse: Response;
      beforeEach(async () => {
        recreateResponse = await pushSyncWrites(sessionToken, {
          writes: [createMealWrite({ meal: { id: mealId } })],
        });
      });

      test("捨てて、消えた食事を生き返らせないこと", async () => {
        expect((await recreateResponse.json<PushResults>()).results[0]?.result).toBe(
          "ignored_tombstone",
        );
        const pulled = await (await pullSyncChanges(sessionToken)).json<PullResult>();
        expect(withoutAccountWideChanges(pulled.changes).map(({ kind }) => kind)).toEqual([
          "meal_estimation_status_deletion",
          "meal_deletion",
        ]);
      });
    });

    describe("消した食事の ID で、範囲の外の作る書き込みを送ったとき", () => {
      let recreateResponse: Response;
      beforeEach(async () => {
        recreateResponse = await pushSyncWrites(sessionToken, {
          writes: [createMealWrite({ meal: { id: mealId, photos: [] } })],
        });
      });

      test("範囲を確かめる前に、削除の印で捨てること", async () => {
        expect((await recreateResponse.json<PushResults>()).results[0]?.result).toBe(
          "ignored_tombstone",
        );
      });
    });

    describe("消した食事の写真の ID を持つ、別の食事の作る書き込みを送ったとき", () => {
      let recreateResponse: Response;
      beforeEach(async () => {
        recreateResponse = await pushSyncWrites(sessionToken, {
          writes: [createMealWrite({ meal: { photos: [{ id: photoIds[0] }] } })],
        });
      });

      test("写真がもう使われているとして受け付けないこと", async () => {
        expect((await recreateResponse.json<PushResults>()).results[0]?.rejectionReason).toBe(
          "photo_already_used",
        );
      });
    });
  });

  describe("知らない ID の食事を消す書き込みを送ったとき", () => {
    let mealId: string;
    let response: Response;
    beforeEach(async () => {
      mealId = generateRecordId();
      response = await pushSyncWrites(sessionToken, { writes: [deleteMealWrite(mealId)] });
    });

    test("削除の印を残して受け付けること", async () => {
      expect((await response.json<PushResults>()).results[0]?.result).toBe("applied");
      const pulled = await (await pullSyncChanges(sessionToken)).json<PullResult>();
      expect(
        withoutAccountWideChanges(pulled.changes).map(({ kind, recordId: id }) => ({
          kind,
          recordId: id,
        })),
      ).toEqual([
        { kind: "meal_deletion", recordId: mealId },
        { kind: "meal_estimation_status_deletion", recordId: mealId },
      ]);
    });

    describe("あとから、その ID の作る書き込みが届いたとき", () => {
      let photoId: string;
      let createResponse: Response;
      beforeEach(async () => {
        photoId = generateRecordId();
        createResponse = await pushSyncWrites(sessionToken, {
          writes: [createMealWrite({ meal: { id: mealId, photos: [{ id: photoId }] } })],
        });
      });

      test("捨てること", async () => {
        expect((await createResponse.json<PushResults>()).results[0]?.result).toBe(
          "ignored_tombstone",
        );
      });

      test("その写真の ID に写真の削除の印を書くこと", async () => {
        const rows = await readRows(accountId, "SELECT meal_photo_id FROM meal_photo_deletions");
        expect(rows).toEqual([{ meal_photo_id: photoId }]);
      });
    });
  });

  describe("食事があるとき", () => {
    let mealId: string;
    let created: ReturnType<typeof createMealWrite>;
    let afterCreated: number;
    beforeEach(async () => {
      mealId = generateRecordId();
      created = createMealWrite({ meal: { id: mealId, eatenAt: Date.UTC(2026, 8, 30, 3, 0) } });
      await pushSyncWrites(sessionToken, { writes: [created] });
      afterCreated = (await (await pullSyncChanges(sessionToken)).json<PullResult>())
        .nextAfterSequence;
    });

    describe("時刻を直す書き込みを送ったとき", () => {
      let write: ReturnType<typeof updateMealWrite>;
      let response: Response;
      beforeEach(async () => {
        write = updateMealWrite(mealId, Date.UTC(2026, 8, 30, 4, 30));
        response = await pushSyncWrites(sessionToken, { writes: [write] });
      });

      test("当てたと書き込みごとの結果を返すこと", async () => {
        expect({ status: response.status, body: await response.json() }).toEqual({
          status: 200,
          body: { results: [{ writeId: write.id, result: "applied" }] },
        });
      });

      test("前回の続きから取りに行くと、直した時刻の食事が返り、時差と送った時刻と入口は変わらないこと", async () => {
        const pulled = await (
          await pullSyncChanges(sessionToken, { afterSequence: afterCreated })
        ).json<PullResult>();
        expect(withoutAccountWideChanges(pulled.changes)).toEqual([
          {
            sequence: expect.any(Number),
            kind: "meal",
            recordId: mealId,
            record: { ...created.meal, eatenAt: Date.UTC(2026, 8, 30, 4, 30) },
          },
        ]);
      });

      describe("もう一度、別の時刻に直したとき", () => {
        beforeEach(async () => {
          await pushSyncWrites(sessionToken, {
            writes: [updateMealWrite(mealId, Date.UTC(2026, 8, 30, 2, 15))],
          });
        });

        test("取りに行くと、あとに受け取った時刻の食事が返ること", async () => {
          const pulled = await (await pullSyncChanges(sessionToken)).json<PullResult>();
          expect(
            withoutAccountWideChanges(pulled.changes).find(({ kind }) => kind === "meal")?.record[
              "eatenAt"
            ],
          ).toBe(Date.UTC(2026, 8, 30, 2, 15));
        });
      });
    });

    describe("今の時刻と同じ時刻に直す書き込みを送ったとき", () => {
      let response: Response;
      beforeEach(async () => {
        response = await pushSyncWrites(sessionToken, {
          writes: [updateMealWrite(mealId, Date.UTC(2026, 8, 30, 3, 0))],
        });
      });

      test("当てたと返すこと", async () => {
        expect((await response.json<PushResults>()).results[0]?.result).toBe("applied");
      });

      test("前回の続きから取りに行っても、変更が無いこと", async () => {
        const pulled = await (
          await pullSyncChanges(sessionToken, { afterSequence: afterCreated })
        ).json<PullResult>();
        expect(withoutAccountWideChanges(pulled.changes)).toEqual([]);
      });
    });

    describe("食事を消したあとに、時刻を直す書き込みを送ったとき", () => {
      let response: Response;
      beforeEach(async () => {
        await pushSyncWrites(sessionToken, { writes: [deleteMealWrite(mealId)] });
        response = await pushSyncWrites(sessionToken, {
          writes: [updateMealWrite(mealId, Date.UTC(2026, 8, 30, 4, 30))],
        });
      });

      test("見つからないとして受け付けず、食事の削除の印を添えること", async () => {
        const [result] = (await response.json<PushResults>()).results;
        expect({
          result: result?.result,
          rejectionReason: result?.rejectionReason,
          current: result?.current,
        }).toEqual({
          result: "rejected",
          rejectionReason: "record_not_found",
          current: {
            status: "deleted",
            change: { kind: "meal_deletion", recordId: mealId, record: {} },
          },
        });
      });
    });
  });

  describe("知らない ID の食事の時刻を直す書き込みを送ったとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await pushSyncWrites(sessionToken, {
        writes: [updateMealWrite(generateRecordId(), Date.UTC(2026, 8, 30, 4, 30))],
      });
    });

    test("見つからないとして受け付けず、食事が無いことを添えること", async () => {
      const [result] = (await response.json<PushResults>()).results;
      expect({
        result: result?.result,
        rejectionReason: result?.rejectionReason,
        current: result?.current,
      }).toEqual({
        result: "rejected",
        rejectionReason: "record_not_found",
        current: { status: "absent" },
      });
    });
  });

  describe("推定できた食事の時刻を直す書き込みを送ったとき", () => {
    let mealId: string;
    let dishIds: string[];
    let pulled: PullResult;
    beforeEach(async () => {
      useFakeClock(Date.now() + 86_400_000);
      mockCreateEstimationProviderOk();
      mealId = await recordPhotographedMeal(sessionToken);
      await runEstimationAlarm(accountId);
      const estimated = await (await pullSyncChanges(sessionToken)).json<PullResult>();
      dishIds = estimated.changes
        .filter(({ kind, record }) => kind === "dish" && record["version"] === 1)
        .map(({ recordId }) => recordId);
      if (dishIds.length === 0) {
        throw new Error("版が 1 の料理が無い");
      }
      await pushSyncWrites(sessionToken, {
        writes: [updateMealWrite(mealId, Date.UTC(2026, 8, 30, 4, 30))],
      });
      pulled = await (
        await pullSyncChanges(sessionToken, { afterSequence: estimated.nextAfterSequence })
      ).json<PullResult>();
    });

    test("前回の続きから取りに行くと、食事のあとに、その食事の料理すべてが版 2 で返ること", () => {
      expect(
        withoutAccountWideChanges(pulled.changes).map(({ kind, recordId, record }) => ({
          kind,
          recordId,
          version: record["version"],
        })),
      ).toEqual([
        { kind: "meal", recordId: mealId, version: undefined },
        ...dishIds.map((recordId) => ({ kind: "dish", recordId, version: 2 })),
      ]);
    });
  });

  describe("本番のサーバーで", () => {
    let fetchSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
    beforeEach(async () => {
      await enableUsageEventSending(accountId);
      fetchSpy = mockPostHogCaptureEndpointOk();
    });

    describe("食事を作る書き込みを送ったとき", () => {
      let write: ReturnType<typeof createMealWrite>;
      beforeEach(async () => {
        write = createMealWrite({
          meal: {
            eatenAt: Date.UTC(2026, 8, 30, 3, 0),
            eatenAtUtcOffsetSeconds: 32_400,
            sentAt: Date.UTC(2026, 8, 30, 3, 25, 20),
            entryMethod: "picked",
          },
        });
        await pushSyncWrites(sessionToken, { writes: [write] });
      });

      test("入口と、撮った時刻から送った時刻までの分と、その日の何回目かを PostHog に送ること", () => {
        expect(readPostHogCapturedEvents(fetchSpy)).toEqual([
          {
            event: "meal_received",
            distinct_id: accountId,
            properties: {
              entry_method: "picked",
              minutes_from_eaten_to_sent: 25,
              meal_count_of_day: 1,
              has_caption: false,
              $geoip_disable: true,
            },
          },
        ]);
      });

      describe("同じ書き込みを送り直したとき", () => {
        beforeEach(async () => {
          fetchSpy.mockClear();
          await pushSyncWrites(sessionToken, { writes: [write] });
        });

        test("もう一度は送らないこと", () => {
          expect(readPostHogCapturedEvents(fetchSpy)).toEqual([]);
        });
      });

      describe("同じ食事の作る書き込みを、別の書き込みの ID でもう一度送ったとき", () => {
        beforeEach(async () => {
          fetchSpy.mockClear();
          await pushSyncWrites(sessionToken, {
            writes: [createMealWrite({ meal: { id: write.meal["id"] } })],
          });
        });

        test("もう一度は送らないこと", () => {
          expect(readPostHogCapturedEvents(fetchSpy)).toEqual([]);
        });
      });
    });

    describe("文を添えた食事を作る書き込みを送ったとき", () => {
      beforeEach(async () => {
        await pushSyncWrites(sessionToken, {
          writes: [
            createMealWrite({ sentText: { id: generateRecordId(), body: "ご飯は半分残した" } }),
          ],
        });
      });

      test("添えたことだけを PostHog に送り、文は送らないこと", () => {
        const [received] = readPostHogCapturedEvents(fetchSpy);
        expect(received?.properties["has_caption"]).toBe(true);
        expect(JSON.stringify(fetchSpy.mock.calls)).not.toContain("半分残した");
      });
    });

    describe("時差は違うが、食べた日が同じ食事があるとき", () => {
      beforeEach(async () => {
        await pushSyncWrites(sessionToken, {
          writes: [
            createMealWrite({
              meal: { eatenAt: Date.UTC(2026, 8, 30, 20, 0), eatenAtUtcOffsetSeconds: -25_200 },
            }),
          ],
        });
        fetchSpy.mockClear();
        await pushSyncWrites(sessionToken, {
          writes: [
            createMealWrite({
              meal: { eatenAt: Date.UTC(2026, 8, 30, 10, 0), eatenAtUtcOffsetSeconds: 32_400 },
            }),
          ],
        });
      });

      test("その日の2回目として送ること", () => {
        expect(readPostHogCapturedEvents(fetchSpy)[0]?.properties["meal_count_of_day"]).toBe(2);
      });
    });

    describe("UTC の日付は同じだが、時差で出した食べた日が違う食事があるとき", () => {
      beforeEach(async () => {
        await pushSyncWrites(sessionToken, {
          writes: [
            createMealWrite({
              meal: { eatenAt: Date.UTC(2026, 8, 30, 16, 0), eatenAtUtcOffsetSeconds: 32_400 },
            }),
          ],
        });
        fetchSpy.mockClear();
        await pushSyncWrites(sessionToken, {
          writes: [
            createMealWrite({
              meal: { eatenAt: Date.UTC(2026, 8, 30, 10, 0), eatenAtUtcOffsetSeconds: 32_400 },
            }),
          ],
        });
      });

      test("その日の1回目として送ること", () => {
        expect(readPostHogCapturedEvents(fetchSpy)[0]?.properties["meal_count_of_day"]).toBe(1);
      });
    });

    describe("前の日の食事の時刻を直して日をまたぎ、直した日の食事を作る書き込みを送ったとき", () => {
      beforeEach(async () => {
        const earlier = createMealWrite({
          meal: { eatenAt: Date.UTC(2026, 8, 29, 3, 0), eatenAtUtcOffsetSeconds: 32_400 },
        });
        await pushSyncWrites(sessionToken, {
          writes: [
            earlier,
            updateMealWrite(String(earlier.meal["id"]), Date.UTC(2026, 8, 29, 23, 0)),
          ],
        });
        fetchSpy.mockClear();
        await pushSyncWrites(sessionToken, {
          writes: [
            createMealWrite({
              meal: { eatenAt: Date.UTC(2026, 8, 30, 10, 0), eatenAtUtcOffsetSeconds: 32_400 },
            }),
          ],
        });
      });

      test("直した食事を数えて、その日の2回目として送ること", () => {
        expect(readPostHogCapturedEvents(fetchSpy)[0]?.properties["meal_count_of_day"]).toBe(2);
      });
    });

    describe("同じ日の食事の時刻を直して前の日に移し、その日の食事を作る書き込みを送ったとき", () => {
      beforeEach(async () => {
        const earlier = createMealWrite({
          meal: { eatenAt: Date.UTC(2026, 8, 29, 23, 0), eatenAtUtcOffsetSeconds: 32_400 },
        });
        await pushSyncWrites(sessionToken, {
          writes: [
            earlier,
            updateMealWrite(String(earlier.meal["id"]), Date.UTC(2026, 8, 29, 3, 0)),
          ],
        });
        fetchSpy.mockClear();
        await pushSyncWrites(sessionToken, {
          writes: [
            createMealWrite({
              meal: { eatenAt: Date.UTC(2026, 8, 30, 10, 0), eatenAtUtcOffsetSeconds: 32_400 },
            }),
          ],
        });
      });

      test("前の日に移した食事を数えず、その日の1回目として送ること", () => {
        expect(readPostHogCapturedEvents(fetchSpy)[0]?.properties["meal_count_of_day"]).toBe(1);
      });
    });

    describe("同じ食べた日の食事を消したあとに、食事を作る書き込みを送ったとき", () => {
      beforeEach(async () => {
        const earlier = createMealWrite({
          meal: { eatenAt: Date.UTC(2026, 8, 30, 3, 0), eatenAtUtcOffsetSeconds: 32_400 },
        });
        await pushSyncWrites(sessionToken, {
          writes: [earlier, deleteMealWrite(String(earlier.meal["id"]))],
        });
        fetchSpy.mockClear();
        await pushSyncWrites(sessionToken, {
          writes: [
            createMealWrite({
              meal: { eatenAt: Date.UTC(2026, 8, 30, 10, 0), eatenAtUtcOffsetSeconds: 32_400 },
            }),
          ],
        });
      });

      test("消した食事を数えないこと", () => {
        expect(readPostHogCapturedEvents(fetchSpy)[0]?.properties["meal_count_of_day"]).toBe(1);
      });
    });

    describe("受け付けなかった作る書き込みを送ったとき", () => {
      beforeEach(async () => {
        await pushSyncWrites(sessionToken, {
          writes: [createMealWrite({ meal: { photos: [] } })],
        });
      });

      test("食事を受け取った出来事を送らず、受け付けなかった種類と理由を送ること", () => {
        expect(readPostHogCapturedEvents(fetchSpy)).toEqual([
          expect.objectContaining({
            event: "sync_write_rejected",
            properties: {
              write_kind: "create",
              record_type: "meal",
              reason: "out_of_range",
              $geoip_disable: true,
            },
          }),
        ]);
      });
    });
  });

  describe("使い始めた日より前に撮った食事の作る書き込みを送ったとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await pushSyncWrites(sessionToken, {
        writes: [createMealWrite({ meal: { eatenAt: Date.UTC(2020, 0, 1) } })],
      });
    });

    test("受け付けること", async () => {
      expect((await response.json<PushResults>()).results[0]?.result).toBe("applied");
    });
  });

  describe("写真の無い作る書き込みを送ったとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await pushSyncWrites(sessionToken, {
        writes: [createMealWrite({ meal: { photos: [] } })],
      });
    });

    test("範囲の外として受け付けないこと", async () => {
      expect((await response.json<PushResults>()).results[0]?.rejectionReason).toBe("out_of_range");
    });
  });

  describe("写真が5枚の作る書き込みを送ったとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await pushSyncWrites(sessionToken, {
        writes: [
          createMealWrite({
            meal: { photos: Array.from({ length: 5 }, () => ({ id: generateRecordId() })) },
          }),
        ],
      });
    });

    test("範囲の外として受け付けないこと", async () => {
      expect((await response.json<PushResults>()).results[0]?.rejectionReason).toBe("out_of_range");
    });
  });

  describe("写真の ID がとても多い作る書き込みを送ったとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await pushSyncWrites(sessionToken, {
        writes: [
          createMealWrite({
            meal: { photos: Array.from({ length: 300 }, () => ({ id: generateRecordId() })) },
          }),
        ],
      });
    });

    test("要求ごと失敗せず、範囲の外として受け付けないこと", async () => {
      expect({
        status: response.status,
        reason: (await response.json<PushResults>()).results[0]?.rejectionReason,
      }).toEqual({ status: 200, reason: "out_of_range" });
    });
  });

  describe("添えた文が空白だけの作る書き込みを送ったとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await pushSyncWrites(sessionToken, {
        writes: [createMealWrite({ sentText: { id: generateRecordId(), body: " 　\n" } })],
      });
    });

    test("範囲の外として受け付けないこと", async () => {
      expect((await response.json<PushResults>()).results[0]?.rejectionReason).toBe("out_of_range");
    });
  });

  describe("添えた文が501字の作る書き込みを送ったとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await pushSyncWrites(sessionToken, {
        writes: [createMealWrite({ sentText: { id: generateRecordId(), body: "あ".repeat(501) } })],
      });
    });

    test("範囲の外として受け付けないこと", async () => {
      expect((await response.json<PushResults>()).results[0]?.rejectionReason).toBe("out_of_range");
    });
  });

  describe("添えた文が、前後の空白を除いて絵文字500字の作る書き込みを送ったとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await pushSyncWrites(sessionToken, {
        writes: [
          createMealWrite({ sentText: { id: generateRecordId(), body: ` ${"🍙".repeat(500)} ` } }),
        ],
      });
    });

    test("受け付けること", async () => {
      expect((await response.json<PushResults>()).results[0]?.result).toBe("applied");
    });
  });

  describe("時差が +14:00 より東の作る書き込みを送ったとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await pushSyncWrites(sessionToken, {
        writes: [createMealWrite({ meal: { eatenAtUtcOffsetSeconds: 50_460 } })],
      });
    });

    test("範囲の外として受け付けないこと", async () => {
      expect((await response.json<PushResults>()).results[0]?.rejectionReason).toBe("out_of_range");
    });
  });

  describe("入口が撮った・写真を選んだのどちらでもない作る書き込みを送ったとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await pushSyncWrites(sessionToken, {
        writes: [createMealWrite({ meal: { entryMethod: "typed" } })],
      });
    });

    test("受け付けないこと", async () => {
      expect((await response.json<PushResults>()).results[0]?.rejectionReason).toBe(
        "invalid_entry_method",
      );
    });
  });

  describe("入口が文章（サーバーだけが作る文章の食事の入口）の作る書き込みを送ったとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await pushSyncWrites(sessionToken, {
        writes: [createMealWrite({ meal: { entryMethod: "written" } })],
      });
    });

    test("受け付けないこと", async () => {
      expect((await response.json<PushResults>()).results[0]?.rejectionReason).toBe(
        "invalid_entry_method",
      );
    });
  });

  describe("送ったときのタイムゾーンが IANA 名でなく時差の作る書き込みを送ったとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await pushSyncWrites(sessionToken, {
        writes: [createMealWrite({ meal: { sentTimeZone: "+09:00" } })],
      });
    });

    test("受け付けないこと", async () => {
      expect((await response.json<PushResults>()).results[0]?.rejectionReason).toBe(
        "invalid_time_zone",
      );
    });
  });

  describe("同じ写真の ID を2つ持つ作る書き込みを送ったとき", () => {
    let response: Response;
    beforeEach(async () => {
      const photoId = generateRecordId();
      response = await pushSyncWrites(sessionToken, {
        writes: [createMealWrite({ meal: { photos: [{ id: photoId }, { id: photoId }] } })],
      });
    });

    test("受け付けないこと", async () => {
      expect((await response.json<PushResults>()).results[0]?.rejectionReason).toBe(
        "duplicate_photo_ids",
      );
    });
  });
  describe("時刻と料理の名前と量と材料を直し、推定し直しで材料が置き換わった料理と、直していない料理を持つ食事を消す書き込みを送ったとき", () => {
    let mealId: string;
    let dishIds: string[];
    let ingredientIds: string[];
    let estimationCountsBefore: Awaited<ReturnType<typeof countEstimations>>;
    let estimationCountsAfter: Awaited<ReturnType<typeof countEstimations>>;
    let write: ReturnType<typeof deleteMealWrite>;
    let inspected: Awaited<ReturnType<typeof inspectDeletedContents>>;
    let deletionReceipt: { kind: string; recordType: string; recordId: string };
    beforeEach(async () => {
      useFakeClock(Date.now() + 86_400_000);
      mockCreateEstimationProviderOk();
      const prepared = await recordMealWithCorrectedDish(accountId, sessionToken);
      mealId = prepared.mealId;
      dishIds = [prepared.dishId, prepared.untouchedDishId];
      ingredientIds = [...prepared.ingredientIds, ...prepared.untouchedIngredientIds];
      estimationCountsBefore = await countEstimations(accountId);
      write = deleteMealWrite(mealId);
      await pushSyncWrites(sessionToken, { writes: [write] });
      inspected = await inspectDeletedContents(accountId, {
        mealIds: [mealId],
        dishIds,
        ingredientIds,
      });
      estimationCountsAfter = await countEstimations(accountId);
      deletionReceipt = { kind: "delete", recordType: "meal", recordId: mealId };
    });

    test("控えを外部キーで指す表のうち、削除の印と帳簿のほかに、消した食事・料理・材料の控えから辿れる行が残らないこと", () => {
      expect({
        countsCorrectionTables: [
          "meal_eaten_at_corrections",
          "dish_name_corrections",
          "dish_quantity_corrections",
          "ingredient_quantity_corrections",
          "estimation_schedule_cancellations",
        ].every((table) => inspected.tablesReferringToReceipts.includes(table)),
        leftoverRowsByTable: inspected.leftoverRowsByTable,
      }).toEqual({ countsCorrectionTables: true, leftoverRowsByTable: {} });
    });

    test("食事・料理・当てた推定・推定の量・材料・栄養・比例の明細・つなぎ・取り消しが残らないこと", () => {
      expect(inspected.contentCounts).toEqual({
        dishes: 0,
        estimationApplications: 0,
        estimatedQuantities: 0,
        ingredients: 0,
        ingredientNutrients: 0,
        foodCompositionIngredients: 0,
        proportions: 0,
        dishScheduleLinks: 0,
        cancellationsOfLinkedSchedules: 0,
        meals: 0,
      });
    });

    test("料理と、前の推定の材料も含むすべての材料の削除の印を、食事を消した書き込みの控えつきで書くこと", () => {
      expect({
        dishes: inspected.dishDeletionReceipts,
        ingredients: inspected.ingredientDeletionReceipts,
      }).toEqual({
        dishes: Object.fromEntries(dishIds.map((id) => [id, deletionReceipt])),
        ingredients: Object.fromEntries(ingredientIds.map((id) => [id, deletionReceipt])),
      });
    });

    test("予定と推定は残ること", () => {
      expect(estimationCountsAfter).toEqual(estimationCountsBefore);
    });

    test("外部キーの違反が無いこと", () => {
      expect(inspected.foreignKeyViolations).toEqual([]);
    });
  });
});
