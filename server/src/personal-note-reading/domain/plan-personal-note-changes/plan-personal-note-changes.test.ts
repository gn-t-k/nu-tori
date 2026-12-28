import { describe, expect, test } from "vitest";
import { generateRecordId } from "../../../domain/record-id";
import type { PersonalNote } from "../../../personal-note/domain/personal-note";
import { planPersonalNoteChanges } from "./index";

const note = (body: string): PersonalNote => ({
  id: generateRecordId(),
  body,
  addedAt: new Date("2026-10-10T00:00:00Z"),
});

const plan = (
  readChanges: Parameters<typeof planPersonalNoteChanges>[0]["readChanges"],
  overrides: Partial<Parameters<typeof planPersonalNoteChanges>[0]> = {},
) =>
  planPersonalNoteChanges({
    readChanges,
    givenNotes: overrides.currentNotes ?? [],
    currentNotes: [],
    openQuestionBodies: [],
    asksHealthConditions: true,
    ...overrides,
  });

describe("読み取った変更を、今の覚えていることに照らす", () => {
  test("もうある文と、同じ答えの中で重なる文は足さないこと", () => {
    expect(
      plan(
        [
          { type: "add", body: "魚は苦手" },
          { type: "add", body: " 肉は苦手 " },
          { type: "add", body: "肉は苦手" },
        ],
        { currentNotes: [note("魚は苦手")] },
      ),
    ).toEqual([{ type: "added", body: "肉は苦手" }]);
  });

  test("長すぎる文と空の文は落とすこと", () => {
    expect(
      plan([
        { type: "add", body: "あ".repeat(501) },
        { type: "add", body: " " },
      ]),
    ).toEqual([]);
  });

  test("上限まであるときは足さず、消した分だけ足せること", () => {
    const currentNotes = Array.from({ length: 50 }, (_, index) => note(`好み ${index}`));
    const [first] = currentNotes;
    if (first === undefined) {
      throw new Error("覚えていることが無い");
    }

    expect(plan([{ type: "add", body: "魚は苦手" }], { currentNotes })).toEqual([]);
    expect(
      plan(
        [
          { type: "remove", noteId: first.id },
          { type: "add", body: "魚は苦手" },
          { type: "add", body: "肉は苦手" },
        ],
        { currentNotes },
      ),
    ).toEqual([
      { type: "removed", noteId: first.id, previousBody: "好み 0" },
      { type: "added", body: "魚は苦手" },
    ]);
  });

  test("合わせて 5,000 字を超える分は足さず、長くも書き換えず、聞かず、消した分だけ足せること", () => {
    const [first, second, ...others] = Array.from({ length: 10 }, (_, index) =>
      note(`${index}`.repeat(500)),
    );
    if (first === undefined || second === undefined) {
      throw new Error("覚えていることが無い");
    }

    expect(
      plan(
        [
          { type: "add", body: "魚は苦手" },
          { type: "ask", body: "痛風がある" },
          { type: "remove", noteId: first.id },
          { type: "add", body: "あ".repeat(499) },
          { type: "ask", body: "痛風がある。" },
          { type: "replace", noteId: second.id, body: "い".repeat(100) },
          { type: "add", body: "肉は苦手" },
        ],
        { currentNotes: [first, second, ...others] },
      ),
    ).toEqual([
      { type: "removed", noteId: first.id, previousBody: first.body },
      { type: "added", body: "あ".repeat(499) },
      {
        type: "replaced",
        noteId: second.id,
        previousBody: second.body,
        body: "い".repeat(100),
      },
      { type: "added", body: "肉は苦手" },
    ]);
  });

  test("書き換えて合わせて 5,000 字を超えるときは、書き換えないこと", () => {
    const short = note("い");
    const others = Array.from({ length: 10 }, (_, index) => note(`${index}`.repeat(499)));

    expect(
      plan([{ type: "replace", noteId: short.id, body: "い".repeat(11) }], {
        currentNotes: [short, ...others],
      }),
    ).toEqual([]);
  });

  test("同じものを2回変えないこと", () => {
    const current = note("夕飯はコンビニ");

    expect(
      plan(
        [
          { type: "replace", noteId: current.id, body: "夕飯は自炊" },
          { type: "remove", noteId: current.id },
        ],
        { currentNotes: [current] },
      ),
    ).toEqual([
      {
        type: "replaced",
        noteId: current.id,
        previousBody: "夕飯はコンビニ",
        body: "夕飯は自炊",
      },
    ]);
  });

  test("提供元に渡したあとに直された・消されたものは変えないこと", () => {
    const given = note("夕飯はコンビニ");
    const removed = note("お酒は週末だけ");

    expect(
      plan(
        [
          { type: "remove", noteId: given.id },
          { type: "remove", noteId: removed.id },
        ],
        { givenNotes: [given, removed], currentNotes: [{ ...given, body: "夕飯は外食" }] },
      ),
    ).toEqual([]);
  });

  test("もう聞いていることと、病名などを覚えない設定のあいだは、聞かないこと", () => {
    const ask = [{ type: "ask", body: "痛風がある" }] as const;

    expect(plan(ask)).toEqual([{ type: "asked", body: "痛風がある" }]);
    expect(plan(ask, { openQuestionBodies: ["痛風がある"] })).toEqual([]);
    expect(plan(ask, { asksHealthConditions: false })).toEqual([]);
  });
});
