import { beforeEach, describe, expect, test } from "vitest";
import { z } from "zod";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { LlmCallError } from "../../domain/llm-call-error";
import { generateRecordId } from "../../domain/record-id";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { enableUsageEventSending } from "../../http/sync-routes/testing/enable-usage-event-sending";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites, type PushResults } from "../../http/sync-routes/testing/push-sync-writes";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { updateHealthConditionNoteSettingWrite } from "../../account-settings/http/testing/update-health-condition-note-setting-write";
import { updatePersonalNoteReadingSettingWrite } from "../../account-settings/http/testing/update-personal-note-reading-setting-write";
import { signInTestAccount } from "../../http/testing";
import { mockCaptureExceptionOk } from "../../observability/capture-exception.mock";
import {
  mockPostHogCaptureEndpointOk,
  readPostHogCapturedEvents,
} from "../../observability/testing";
import { createPersonalNoteWrite } from "../../personal-note/http/testing/create-personal-note-write";
import { deletePersonalNoteWrite } from "../../personal-note/http/testing/delete-personal-note-write";
import { updatePersonalNoteWrite } from "../../personal-note/http/testing/update-personal-note-write";
import {
  mockCreateConversationProviderError,
  mockCreateConversationProviderOk,
} from "../../reply/durable-object/create-conversation-provider/create-conversation-provider.mock";
import type { ReadPersonalNoteChange } from "../../reply/domain/conversation-provider";
import type { PersonalNote } from "../../personal-note/domain/personal-note";
import { readGenerateReplyContexts } from "../../reply/http/testing/read-generate-reply-contexts";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";

const changesSchema = z.array(
  z.object({
    id: z.string(),
    type: z.string(),
    personalNoteId: z.string().optional(),
    body: z.string().optional(),
  }),
);

type Change = z.infer<typeof changesSchema>[number];

const readAs = (
  read: (request: {
    body: string;
    notes: readonly PersonalNote[];
  }) => readonly ReadPersonalNoteChange[] | Promise<readonly ReadPersonalNoteChange[]>,
) =>
  mockCreateConversationProviderOk({ classification: "conversation", personalNoteChanges: read });

describe("送った文章から、覚えていることを読み取る", () => {
  let accountId: string;
  let push: (...writes: unknown[]) => Promise<PushResults["results"]>;
  let pull: () => Promise<{ kind: string; recordId: string; record: Record<string, unknown> }[]>;
  let pullRecordsOf: (kind: string) => Promise<Record<string, unknown>[]>;
  let readNotes: () => Promise<unknown[]>;
  let readChanges: (sentTextId: string) => Promise<Change[] | undefined>;
  let send: (body: string, requestsPersonalNoteReading?: boolean) => Promise<string>;
  let answer: (sentTextId: string, changeId: string, remembers: boolean) => unknown;
  let undo: (sentTextId: string, changeId: string) => unknown;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    let sessionToken: string;
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    const clock = useFakeClock(Date.now() + 86_400_000);
    push = async (...writes) =>
      (await (await pushSyncWrites(sessionToken, { writes })).json<PushResults>()).results;
    pull = async () => (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes;
    pullRecordsOf = async (kind) =>
      (await pull()).filter((change) => change.kind === kind).map(({ record }) => record);
    readNotes = async () => (await pullRecordsOf("personal_note")).map((record) => record["body"]);
    readChanges = async (sentTextId) => {
      const found = (await pull()).find(
        ({ kind, recordId }) => kind === "personal_note_reading" && recordId === sentTextId,
      );
      return found === undefined ? undefined : changesSchema.parse(found.record["changes"]);
    };
    send = async (body, requestsPersonalNoteReading = true) => {
      clock.advance(60_000);
      const write = createSentTextWrite({ sentText: { body } });
      await push({ ...write, requestsPersonalNoteReading });
      await runEstimationAlarm(accountId);
      return String(write.sentText["id"]);
    };
    answer = (sentTextId, changeId, remembers) => ({
      id: generateRecordId(),
      type: "answer_personal_note_question",
      sentTextId,
      changeId,
      remembers,
    });
    undo = (sentTextId, changeId) => ({
      id: generateRecordId(),
      type: "undo_personal_note_change",
      sentTextId,
      changeId,
    });
  });

  const firstChangeOf = async (sentTextId: string): Promise<Change> => {
    const change = (await readChanges(sentTextId))?.[0];
    if (change === undefined) {
      throw new Error("読み取った変更が無い");
    }
    return change;
  };

  describe("好みを書いた会話を送ったとき", () => {
    let spy: ReturnType<typeof readAs>;
    let sentTextId: string;
    beforeEach(async () => {
      spy = readAs(({ body }) =>
        body === "魚が苦手です" ? [{ type: "add", body: "魚は苦手" }] : [],
      );
      sentTextId = await send("魚が苦手です");
    });

    test("覚えて、その文章の変更として届くこと", async () => {
      const [note] = await pullRecordsOf("personal_note");

      expect(note).toEqual(expect.objectContaining({ body: "魚は苦手" }));
      expect(await readChanges(sentTextId)).toEqual([
        { id: expect.any(String), type: "added", personalNoteId: note?.["id"] },
      ]);
    });

    test("次の返事の文脈に入ること", async () => {
      await send("夜は何を食べよう");

      expect(
        readGenerateReplyContexts(spy).map(
          ({ structuredValues }) => structuredValues.personalNotes,
        ),
      ).toEqual([[], ["魚は苦手"]]);
    });

    test("変えることが無い文章では、変更が届かないこと", async () => {
      expect(await readChanges(await send("夜は何を食べよう"))).toBeUndefined();
    });
  });

  test("読み取りを頼まない版のアプリから送った文章では、読み取らないこと", async () => {
    readAs(() => [{ type: "add", body: "魚は苦手" }]);
    await send("魚が苦手です", false);

    expect(await readNotes()).toEqual([]);
  });

  describe("会話から覚えるのを止めているとき", () => {
    beforeEach(async () => {
      readAs(({ body }) => [{ type: "add", body }]);
      await push(updatePersonalNoteReadingSettingWrite(false));
      await send("魚が苦手です");
    });

    test("読み取らないこと", async () => {
      expect(await readNotes()).toEqual([]);
    });

    test("また覚えるようにしても、止めているあいだの文章は読まず、あとの文章から読むこと", async () => {
      await push(updatePersonalNoteReadingSettingWrite(true));
      await send("肉が苦手です");
      await runEstimationAlarm(accountId);

      expect(await readNotes()).toEqual(["肉が苦手です"]);
    });

    test("止めているあいだの文章が、また覚えるようにしたことと一緒に届いても、読まないこと", async () => {
      await push(
        {
          ...createSentTextWrite({ sentText: { body: "肉が苦手です" } }),
          requestsPersonalNoteReading: true,
        },
        updatePersonalNoteReadingSettingWrite(true),
      );
      await runEstimationAlarm(accountId);

      expect(await readNotes()).toEqual([]);
    });
  });

  describe("食事に読み分けた文章を送ったとき", () => {
    beforeEach(async () => {
      mockCreateConversationProviderOk({
        classification: "meal",
        personalNoteChanges: () => [{ type: "add", body: "魚は苦手" }],
      });
      await send("昼に親子丼");
    });

    test("読み取らないこと", async () => {
      expect(await readNotes()).toEqual([]);
    });
  });

  describe("会話から書き換えたとき", () => {
    let noteId: string;
    let sentTextId: string;
    let change: Change;
    beforeEach(async () => {
      noteId = generateRecordId();
      await push(createPersonalNoteWrite({ id: noteId, body: "夕飯はコンビニ" }));
      readAs(({ notes }) =>
        notes.map(({ id }) => ({ type: "replace", noteId: id, body: "夕飯は自炊" })),
      );
      sentTextId = await send("最近は夕飯を自炊してます");
      change = await firstChangeOf(sentTextId);
    });

    test("新しい文になり、前の文が変更に付くこと", async () => {
      expect(await readNotes()).toEqual(["夕飯は自炊"]);
      expect(change).toEqual(
        expect.objectContaining({
          type: "replaced",
          personalNoteId: noteId,
          body: "夕飯はコンビニ",
        }),
      );
    });

    test("元に戻すと、前の文に戻ること", async () => {
      await push(undo(sentTextId, change.id));

      expect(await readNotes()).toEqual(["夕飯はコンビニ"]);
      expect(await readChanges(sentTextId)).toEqual([{ id: change.id, type: "undone" }]);
    });

    test("2回元に戻しても、あとから直した文を上書きしないこと", async () => {
      await push(
        undo(sentTextId, change.id),
        updatePersonalNoteWrite({ id: noteId, body: "夕飯は外食" }),
        undo(sentTextId, change.id),
      );

      expect(await readNotes()).toEqual(["夕飯は外食"]);
    });

    test("自分で直したあとは、前の文が端末からも消え、元に戻しても変わらないこと", async () => {
      await push(updatePersonalNoteWrite({ id: noteId, body: "夕飯は外食" }));

      expect(await readChanges(sentTextId)).toEqual([
        { id: change.id, type: "replaced", personalNoteId: noteId },
      ]);
      await push(undo(sentTextId, change.id));
      expect(await readNotes()).toEqual(["夕飯は外食"]);
    });
  });

  describe("会話から短く書き換えたあと、合わせて 5,000 字まで足したとき", () => {
    let sentTextId: string;
    let change: Change;
    beforeEach(async () => {
      const noteId = generateRecordId();
      await push(createPersonalNoteWrite({ id: noteId, body: "い".repeat(500) }));
      readAs(({ notes }) => notes.map(({ id }) => ({ type: "replace", noteId: id, body: "い" })));
      sentTextId = await send("最近は夕飯を自炊してます");
      change = await firstChangeOf(sentTextId);
      await push(
        ...Array.from({ length: 9 }, () =>
          createPersonalNoteWrite({ id: generateRecordId(), body: "あ".repeat(500) }),
        ),
        createPersonalNoteWrite({ id: generateRecordId(), body: "う".repeat(499) }),
      );
    });

    test("元に戻すと、上限を超えても前の文に戻り、そのあと短くする書き換えは受け付けること", async () => {
      await push(undo(sentTextId, change.id));
      expect(await readNotes()).toContain("い".repeat(500));

      const results = await push(
        updatePersonalNoteWrite({ id: String(change.personalNoteId), body: "い".repeat(499) }),
        createPersonalNoteWrite({ id: generateRecordId(), body: "え" }),
      );
      expect(results.map(({ rejectionReason }) => rejectionReason)).toEqual([
        undefined,
        "out_of_range",
      ]);
    });
  });

  describe("会話から消したとき", () => {
    let noteId: string;
    let sentTextId: string;
    let change: Change;
    beforeEach(async () => {
      noteId = generateRecordId();
      await push(createPersonalNoteWrite({ id: noteId, body: "えびは食べられない" }));
      readAs(({ notes }) => notes.map(({ id }) => ({ type: "remove", noteId: id })));
      sentTextId = await send("えびを食べられるようになりました");
      change = await firstChangeOf(sentTextId);
    });

    test("消えて、前の文が変更に付くこと", async () => {
      expect(await readNotes()).toEqual([]);
      expect(change).toEqual(
        expect.objectContaining({ type: "removed", body: "えびは食べられない" }),
      );
    });

    test("元に戻したものを、また消せること", async () => {
      await push(undo(sentTextId, change.id));
      const [restored] = await pullRecordsOf("personal_note");
      expect(restored?.["body"]).toBe("えびは食べられない");

      await push(deletePersonalNoteWrite(String(restored?.["id"])));
      expect(await readNotes()).toEqual([]);
    });

    test("使う人が消した書き込みがあとから届いたら、前の文も消し、元に戻しても戻らないこと", async () => {
      await push(deletePersonalNoteWrite(noteId), undo(sentTextId, change.id));

      expect(await readNotes()).toEqual([]);
      expect(await readRows(accountId, "SELECT body FROM personal_note_change_bodies")).toEqual([]);
    });
  });

  describe("会話から消したものを、別の端末で直していたとき", () => {
    let sentTextId: string;
    beforeEach(async () => {
      const noteId = generateRecordId();
      await push(createPersonalNoteWrite({ id: noteId, body: "えびは食べられない" }));
      readAs(({ notes }) => notes.map(({ id }) => ({ type: "remove", noteId: id })));
      sentTextId = await send("えびを食べられるようになりました");
      await push(updatePersonalNoteWrite({ id: noteId, body: "生のえびだけ苦手" }));
    });

    test("直した文が残り、消した文には戻せないこと", async () => {
      const change = await firstChangeOf(sentTextId);
      await push(undo(sentTextId, change.id));

      expect(change).not.toHaveProperty("body");
      expect(await readNotes()).toEqual(["生のえびだけ苦手"]);
    });
  });

  describe("会話から消したのと同じ文を、自分で足して消したとき", () => {
    beforeEach(async () => {
      await push(createPersonalNoteWrite({ id: generateRecordId(), body: "えびは食べられない" }));
      readAs(({ notes }) => notes.map(({ id }) => ({ type: "remove", noteId: id })));
      await send("えびを食べられるようになりました");
      const id = generateRecordId();
      await push(createPersonalNoteWrite({ id, body: "えびは食べられない" }));
      await push(deletePersonalNoteWrite(id));
    });

    test("前の文を残さないこと", async () => {
      expect(await readRows(accountId, "SELECT body FROM personal_note_change_bodies")).toEqual([]);
    });
  });

  describe("覚えたあとに会話から消した病名を、また聞かれたとき", () => {
    let sentTextId: string;
    beforeEach(async () => {
      readAs(({ body, notes }) =>
        body === "治りました"
          ? notes.map(({ id }) => ({ type: "remove", noteId: id }))
          : [{ type: "ask", body: "痛風がある" }],
      );
      const rememberedId = await send("痛風です");
      await push(answer(rememberedId, (await firstChangeOf(rememberedId)).id, true));
      await send("治りました");
      sentTextId = await send("また痛風と言われました");
    });

    test("断ると、前に消した同じ文も残さないこと", async () => {
      await push(answer(sentTextId, (await firstChangeOf(sentTextId)).id, false));

      expect(await readRows(accountId, "SELECT body FROM personal_note_change_bodies")).toEqual([]);
    });
  });

  test("読み取りを待つあいだに会話から覚えるのを止めたら、覚えないこと", async () => {
    readAs(async () => {
      await push(updatePersonalNoteReadingSettingWrite(false));
      return [{ type: "add", body: "魚は苦手" }];
    });
    await send("魚が苦手です");

    expect(await readNotes()).toEqual([]);
  });

  test("病名などを覚えない設定にすると、病名は聞かず、好みは覚えること", async () => {
    readAs(() => [
      { type: "ask", body: "痛風がある" },
      { type: "add", body: "魚は苦手" },
    ]);
    await push(updateHealthConditionNoteSettingWrite(false));
    const sentTextId = await send("痛風です。魚は苦手です");

    expect((await readChanges(sentTextId))?.map(({ type }) => type)).toEqual(["added"]);
  });

  describe("覚えてよいか聞いているとき", () => {
    let firstSentTextId: string;
    let secondSentTextId: string;
    let question: Change;
    beforeEach(async () => {
      readAs(({ body }) => [{ type: "ask", body }]);
      firstSentTextId = await send("痛風がある");
      secondSentTextId = await send("血圧の薬を飲んでいる");
      question = await firstChangeOf(firstSentTextId);
    });

    test("答えるまで覚えず、聞いている文が届くこと", async () => {
      expect(await readNotes()).toEqual([]);
      expect(question).toEqual(expect.objectContaining({ type: "asked", body: "痛風がある" }));
    });

    test("「覚える」と答えると、聞いていた ID で覚えること", async () => {
      await push(answer(firstSentTextId, question.id, true));

      expect(await pullRecordsOf("personal_note")).toEqual([
        expect.objectContaining({ id: question.personalNoteId, body: "痛風がある" }),
      ]);
      expect(await readChanges(firstSentTextId)).toEqual([
        { id: question.id, type: "added", personalNoteId: question.personalNoteId },
      ]);
    });

    test("聞いている ID を端末が先に使っていたら、「覚える」を断らず、端末の文を残すこと", async () => {
      const results = await push(
        createPersonalNoteWrite({ id: String(question.personalNoteId), body: "塩分は控えめ" }),
        answer(firstSentTextId, question.id, true),
      );

      expect(results.map(({ result }) => result)).toEqual(["applied", "applied"]);
      expect(await readNotes()).toEqual(["塩分は控えめ"]);
    });

    test("合わせて 5,000 字あるときの「覚える」は、断らずに受け取って聞いたままにし、空けてから答えると覚えること", async () => {
      const id = generateRecordId();
      await push(
        createPersonalNoteWrite({ id, body: "い".repeat(500) }),
        ...Array.from({ length: 9 }, () =>
          createPersonalNoteWrite({ id: generateRecordId(), body: "あ".repeat(500) }),
        ),
      );
      const results = await push(answer(firstSentTextId, question.id, true));
      expect(results.map(({ result }) => result)).toEqual(["applied"]);
      expect(await readNotes()).not.toContain("痛風がある");
      expect(await readChanges(firstSentTextId)).toEqual([question]);

      await push(deletePersonalNoteWrite(id), answer(firstSentTextId, question.id, true));
      expect(await readNotes()).toContain("痛風がある");
    });

    test("断ると、ほかの問いも閉じ、聞いていた文を残さず、もう聞かないこと", async () => {
      await push(answer(firstSentTextId, question.id, false));

      expect(await readChanges(firstSentTextId)).toEqual([{ id: question.id, type: "declined" }]);
      expect((await readChanges(secondSentTextId))?.map(({ type }) => type)).toEqual(["declined"]);
      expect(await readRows(accountId, "SELECT body FROM personal_note_change_bodies")).toEqual([]);
      expect(await readChanges(await send("腎臓が悪い"))).toBeUndefined();
    });

    test("断ると、病名なども覚える設定がオフになって届き、オンに戻すとまた聞くこと", async () => {
      await push(answer(firstSentTextId, question.id, false));
      expect(await pullRecordsOf("account_settings")).toEqual([
        expect.objectContaining({ remembersHealthConditions: false }),
      ]);

      await push(updateHealthConditionNoteSettingWrite(true));
      expect((await readChanges(await send("腎臓が悪い")))?.map(({ type }) => type)).toEqual([
        "asked",
      ]);
      expect(await readChanges(firstSentTextId)).toEqual([{ id: question.id, type: "declined" }]);
    });

    test("断ったあとに別の端末から「覚える」が届いても断らずに受け取り、覚えず、その端末から外す変更を届けること", async () => {
      const results = await push(
        answer(firstSentTextId, question.id, false),
        answer(firstSentTextId, question.id, true),
        answer(firstSentTextId, generateRecordId(), true),
      );

      expect(results.map(({ result }) => result)).toEqual(["applied", "applied", "applied"]);
      expect(await readNotes()).toEqual([]);
      expect(await pull()).toContainEqual(
        expect.objectContaining({
          kind: "personal_note_deletion",
          recordId: question.personalNoteId,
        }),
      );
    });

    test("設定をオンに戻したあとに、閉じた問いを別の端末から断っても、設定をオフにすること", async () => {
      const second = await firstChangeOf(secondSentTextId);
      await push(
        answer(firstSentTextId, question.id, false),
        updateHealthConditionNoteSettingWrite(true),
        answer(secondSentTextId, second.id, false),
      );

      expect(await pullRecordsOf("account_settings")).toEqual([
        expect.objectContaining({ remembersHealthConditions: false }),
      ]);
    });

    test("「覚える」のあとに別の端末から断ると、覚えたものを消し、ほかの問いも閉じること", async () => {
      await push(
        answer(firstSentTextId, question.id, true),
        answer(firstSentTextId, question.id, false),
      );

      expect(await readNotes()).toEqual([]);
      expect(await readChanges(firstSentTextId)).toEqual([{ id: question.id, type: "declined" }]);
      expect((await readChanges(secondSentTextId))?.map(({ type }) => type)).toEqual(["declined"]);
    });
  });

  test("読み取りを待つあいだに使う人が直した文は、書き換えないこと", async () => {
    const id = generateRecordId();
    await push(createPersonalNoteWrite({ id, body: "夕飯はコンビニ" }));
    readAs(async ({ notes }) => {
      await push(updatePersonalNoteWrite({ id, body: "夕飯は外食" }));
      return notes.map((note) => ({ type: "replace", noteId: note.id, body: "夕飯は自炊" }));
    });
    await send("最近は夕飯を自炊してます");

    expect(await readNotes()).toEqual(["夕飯は外食"]);
  });

  describe("提供元が失敗したとき", () => {
    beforeEach(async () => {
      mockCaptureExceptionOk();
      mockCreateConversationProviderError({
        failingCall: "read_personal_note_changes",
        error: new LlmCallError({ errorType: "overloaded_error" }),
      });
      await send("魚が苦手です");
    });

    test("やり直さないこと", async () => {
      readAs(() => [{ type: "add", body: "魚は苦手" }]);
      await send("夜は何を食べよう", false);

      expect(await readNotes()).toEqual([]);
    });
  });

  describe("提供元の応答を SDK が読めずに投げたとき", () => {
    let captureSpy: ReturnType<typeof mockCaptureExceptionOk>;
    beforeEach(async () => {
      captureSpy = mockCaptureExceptionOk();
      readAs(() => Promise.reject(new SyntaxError("Unexpected token '痛風がある'")));
      await send("魚が苦手です");
    });

    test("アラームを止めず、応答の一部が載る文を送らないこと", () => {
      expect(captureSpy).toHaveBeenCalledWith(
        expect.objectContaining({ errorType: "invalid_response" }),
      );
      expect(captureSpy.mock.calls.map(([error]) => String(error)).join()).not.toMatch(/痛風/);
    });
  });

  describe("利用状況を送るとき", () => {
    let captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
    beforeEach(async () => {
      await enableUsageEventSending(accountId);
      captureSpy = mockPostHogCaptureEndpointOk();
      readAs(() => [{ type: "ask", body: "痛風がある" }]);
      const sentTextId = await send("痛風があります");
      const question = await firstChangeOf(sentTextId);
      await push(
        answer(sentTextId, question.id, false),
        answer(sentTextId, generateRecordId(), true),
      );
    });

    test("聞いたことも、答えたことも、文も送らないこと", () => {
      expect(JSON.stringify(readPostHogCapturedEvents(captureSpy))).not.toMatch(
        /痛風|asked|personal_note_reading|answer/,
      );
    });
  });
});
