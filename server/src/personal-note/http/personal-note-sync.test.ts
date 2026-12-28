import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { generateRecordId } from "../../domain/record-id";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites, type PushResults } from "../../http/sync-routes/testing/push-sync-writes";
import { withoutAccountWideChanges } from "../../http/sync-routes/testing/without-account-wide-changes";
import { signInTestAccount } from "../../http/testing";
import { createPersonalNoteWrite } from "./testing/create-personal-note-write";
import { deletePersonalNoteWrite } from "./testing/delete-personal-note-write";
import { updatePersonalNoteWrite } from "./testing/update-personal-note-write";

describe("覚えていることの同期", () => {
  let push: (...writes: unknown[]) => Promise<PushResults["results"]>;
  let pull: () => Promise<Omit<PullResult["changes"][number], "sequence">[]>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    const { sessionToken } = await signInTestAccount(generateRecordId());
    push = async (...writes) =>
      (await (await pushSyncWrites(sessionToken, { writes })).json<PushResults>()).results;
    pull = async () =>
      withoutAccountWideChanges(
        (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes,
      ).map(({ kind, recordId, record }) => ({ kind, recordId, record }));
  });

  describe("自分で足したとき", () => {
    let id: string;
    beforeEach(async () => {
      id = generateRecordId();
      await push(createPersonalNoteWrite({ id, body: "  魚は苦手\n" }));
    });

    test("前後の空白を除いた文が届くこと", async () => {
      expect(await pull()).toEqual([
        {
          kind: "personal_note",
          recordId: id,
          record: { id, body: "魚は苦手", addedAt: expect.any(Number) },
        },
      ]);
    });

    test("同じ ID でもう一度足しても、前の文のままなこと", async () => {
      const results = await push(createPersonalNoteWrite({ id, body: "肉は苦手" }));

      expect(results.map(({ result }) => result)).toEqual(["ignored_duplicate"]);
      expect((await pull()).map(({ record }) => record["body"])).toEqual(["魚は苦手"]);
    });

    test("書き換えると、新しい文が届くこと", async () => {
      await push(updatePersonalNoteWrite({ id, body: "生魚は苦手" }));

      expect((await pull()).map(({ record }) => record["body"])).toEqual(["生魚は苦手"]);
    });

    test("消すと、文を持たない削除の印が届くこと", async () => {
      await push(deletePersonalNoteWrite(id));

      expect(await pull()).toEqual([{ kind: "personal_note_deletion", recordId: id, record: {} }]);
    });

    test("2台から消しても、どちらも受け付けること", async () => {
      const results = await push(deletePersonalNoteWrite(id), deletePersonalNoteWrite(id));

      expect(results.map(({ result }) => result)).toEqual(["applied", "applied"]);
    });

    test("消したあとに届いた書き換えは、断って削除の印を返すこと", async () => {
      await push(deletePersonalNoteWrite(id));
      const results = await push(updatePersonalNoteWrite({ id, body: "生魚は苦手" }));

      expect(results).toEqual([
        expect.objectContaining({
          result: "rejected",
          rejectionReason: "record_not_found",
          current: expect.objectContaining({
            change: { kind: "personal_note_deletion", recordId: id, record: {} },
          }),
        }),
      ]);
    });
  });

  test("空白だけの文は断ること", async () => {
    const results = await push(createPersonalNoteWrite({ id: generateRecordId(), body: "  " }));

    expect(results.map(({ rejectionReason }) => rejectionReason)).toEqual(["out_of_range"]);
  });

  test("500 字の文は受け付け、501 字の文は断ること", async () => {
    const results = await push(
      createPersonalNoteWrite({ id: generateRecordId(), body: "あ".repeat(500) }),
      createPersonalNoteWrite({ id: generateRecordId(), body: "あ".repeat(501) }),
    );

    expect(results.map(({ result, rejectionReason }) => [result, rejectionReason])).toEqual([
      ["applied", undefined],
      ["rejected", "out_of_range"],
    ]);
  });

  describe("合わせて 5,000 字あるとき", () => {
    let id: string;
    beforeEach(async () => {
      id = generateRecordId();
      await push(
        createPersonalNoteWrite({ id, body: "い".repeat(100) }),
        createPersonalNoteWrite({ id: generateRecordId(), body: "う".repeat(400) }),
        ...Array.from({ length: 9 }, () =>
          createPersonalNoteWrite({ id: generateRecordId(), body: "あ".repeat(500) }),
        ),
      );
    });

    test("1 字も足せず、1 字長くする書き換えも断ること", async () => {
      const results = await push(
        createPersonalNoteWrite({ id: generateRecordId(), body: "え" }),
        updatePersonalNoteWrite({ id, body: "い".repeat(101) }),
      );

      expect(results.map(({ rejectionReason }) => rejectionReason)).toEqual([
        "out_of_range",
        "out_of_range",
      ]);
    });

    test("短くする書き換えは受け付け、空いた分だけ足せること", async () => {
      const results = await push(
        updatePersonalNoteWrite({ id, body: "い".repeat(90) }),
        createPersonalNoteWrite({ id: generateRecordId(), body: "え".repeat(10) }),
      );

      expect(results.map(({ result }) => result)).toEqual(["applied", "applied"]);
    });
  });

  test("50 件あるときは、足すのを断ること", async () => {
    await push(
      ...Array.from({ length: 50 }, (_, index) =>
        createPersonalNoteWrite({ id: generateRecordId(), body: `好み ${index}` }),
      ),
    );
    const results = await push(
      createPersonalNoteWrite({ id: generateRecordId(), body: "51 件目" }),
    );

    expect(results.map(({ rejectionReason }) => rejectionReason)).toEqual(["out_of_range"]);
  });
});
