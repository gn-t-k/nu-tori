import { describe, expect, test } from "vitest";
import { readReplyGuide } from "./read-reply-guide";

describe("体づくりの手引き", () => {
  test("尋ねられた手引きだけを、答え方と一緒に返すこと", () => {
    const guide = readReplyGuide("bulk_pace");

    expect(guide).toMatch(/0\.25〜0\.5%/u);
    expect(guide).not.toMatch(/たんぱく質/u);
    expect(guide).not.toMatch(/維持の目標/u);
    expect(guide.split("\n").at(-1)).toMatch(/^答え方: /u);
  });
});
