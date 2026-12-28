import { describe, expect, test } from "vitest";
import { generateRecordId } from "../../../../domain/record-id";
import { editNoteSentences, listNoteSentences } from "./index";

const longBody = "朝はパン。えびは苦手。\n1. 夕飯は 1.5 人前\n・お酒は週末だけ！\n\n辛いものが好き";

describe("覚えていることを1文ずつに分ける", () => {
  test("行頭の印と文の終わりを除いた文を、何番目の文かと一緒に並べること", () => {
    const sentences = listNoteSentences(
      ["魚は苦手", longBody].map((body) => ({
        id: generateRecordId(),
        body,
        addedAt: new Date("2026-10-10T00:00:00Z"),
      })),
    );

    expect(sentences.map(({ position, text }) => [position, text])).toEqual([
      [0, "魚は苦手"],
      [0, "朝はパン"],
      [1, "えびは苦手"],
      [2, "夕飯は 1.5 人前"],
      [3, "お酒は週末だけ"],
      [4, "辛いものが好き"],
    ]);
  });

  test("直した文と消した文のほかは、一字も変えないこと", () => {
    expect(
      editNoteSentences(longBody, [
        { position: 1, text: undefined },
        { position: 3, text: "お酒は飲まない。" },
      ]),
    ).toBe("朝はパン。\n1. 夕飯は 1.5 人前\n・お酒は飲まない！\n\n辛いものが好き");
  });

  test("1行をまるごと消すと、行も残さないこと", () => {
    expect(
      editNoteSentences("朝はパン\n昼はそば\n夜は鍋", [{ position: 1, text: undefined }]),
    ).toBe("朝はパン\n夜は鍋");
  });

  test("1行の文をすべて消しても、空の行を残さないこと", () => {
    expect(
      editNoteSentences("朝はパン\n昼はそば。夜は鍋\n酒は飲まない", [
        { position: 1, text: undefined },
        { position: 2, text: undefined },
      ]),
    ).toBe("朝はパン\n酒は飲まない");
  });

  test("行の先頭の文だけを消すと、行頭の印を残すこと", () => {
    expect(
      editNoteSentences("・朝はパン。牛乳を飲む。\n2. お酒は週末だけ。ビールが好き。", [
        { position: 0, text: undefined },
        { position: 2, text: undefined },
      ]),
    ).toBe("・牛乳を飲む。\n2. ビールが好き。");
  });

  test("直すところが無ければ元のままで、すべて消せば空になること", () => {
    expect(editNoteSentences(longBody, [])).toBe(longBody);
    expect(editNoteSentences("魚は苦手", [{ position: 0, text: undefined }])).toBe("");
  });
});
