import { beforeEach, describe, expect, test } from "vitest";
import { type RecordId, recordIdSchema } from "../../domain/record-id";
import { findAttachedPhotoIds } from "./find-attached-photo-ids";

describe("返事に初めから渡す写真", () => {
  let earlierPhotoId: RecordId;
  let newPhotoId: RecordId;
  let window: Parameters<typeof findAttachedPhotoIds>[0]["window"];
  beforeEach(() => {
    earlierPhotoId = recordIdSchema.parse("00000000-0000-4000-8000-000000000021");
    newPhotoId = recordIdSchema.parse("00000000-0000-4000-8000-000000000022");
    window = [
      {
        type: "user_utterance",
        at: "2026-10-09T23:30",
        body: "どれがいい？",
        photoIds: [earlierPhotoId],
      },
      { type: "ai_utterance", at: "2026-10-09T23:31", body: "サラダがよさそうです" },
      { type: "user_utterance", at: "2026-10-09T23:40", body: "ありがとう", photoIds: [] },
    ];
  });

  test("応える発言に写真があれば、その写真だけを渡すこと", () => {
    expect(
      findAttachedPhotoIds({
        window,
        newUtterance: { at: "2026-10-09T23:50", body: "こっちは？", photoIds: [newPhotoId] },
      }),
    ).toEqual([newPhotoId]);
  });

  test("応える発言に写真が無ければ、日をまたいでも1時間以内に送られた最後の写真を渡すこと", () => {
    expect(
      findAttachedPhotoIds({
        window,
        newUtterance: { at: "2026-10-10T00:30", body: "ほかのサラダは？", photoIds: [] },
      }),
    ).toEqual([earlierPhotoId]);
  });

  test("1時間より前の写真は渡さないこと", () => {
    expect(
      findAttachedPhotoIds({
        window,
        newUtterance: { at: "2026-10-10T00:31", body: "ほかのサラダは？", photoIds: [] },
      }),
    ).toEqual([]);
  });
});
