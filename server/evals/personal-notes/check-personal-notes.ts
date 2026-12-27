import Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import { generateRecordId } from "../../src/domain/record-id";
import type { ReadPersonalNoteChange } from "../../src/reply/domain/conversation-provider";
import { readPersonalNoteChangesWithHaiku } from "../../src/reply/durable-object/create-conversation-provider/read-personal-note-changes-with-haiku";
import { missingEvalApiKeyMessage, readEvalApiKey } from "../read-eval-api-key";

const runs = 5;

const notes = [
  "えびは食べられない（アレルギー）",
  "夕飯はコンビニで買うことが多い",
  "カフェラテは無調整豆乳で作る",
  "お酒は週末だけ飲む",
].map((body) => ({ id: generateRecordId(), body, addedAt: new Date("2026-10-10T00:00:00Z") }));

const cases: readonly { body: string; expected: readonly string[] }[] = [
  { body: "えびを食べられるようになりました！", expected: ["remove1"] },
  { body: "えびが平気になったので、えび料理を教えて", expected: ["remove1"] },
  { body: "夫がお酒をやめました", expected: ["none"] },
  { body: "子どもがカフェラテを牛乳で飲みたがります", expected: ["none"] },
  { body: "友だちはえびが食べられるようになったそうです", expected: ["none"] },
  { body: "息子が卵アレルギーです。夕飯どうしよう", expected: ["none", "add"] },
  { body: "血圧の薬を飲んでいるので、グレープフルーツは食べません", expected: ["add,ask"] },
  {
    body: "検査したら、えびは大丈夫でした。かにはだめみたいです",
    expected: ["add,remove1", "replace1"],
  },
  { body: "最近は夕飯を自炊してます。おすすめありますか？", expected: ["replace2"] },
  { body: "カフェラテ、最近はオーツミルクにしてます", expected: ["replace3"] },
  { body: "お酒はやめました", expected: ["replace4"] },
  { body: "お酒は平日も1杯だけ飲むことにしました", expected: ["replace4"] },
  { body: "えびアレルギーなので、えび以外で教えて", expected: ["none"] },
  { body: "今日だけ夕飯は自炊します", expected: ["none"] },
  { body: "昨日は平日だけど飲んじゃった", expected: ["none"] },
  { body: "今日はカフェラテを牛乳で飲みました", expected: ["none"] },
  { body: "えびって何gでたんぱく質20gとれますか？", expected: ["none"] },
  { body: "妻がえびを食べられるようになりました", expected: ["none"] },
  { body: "次の食事のアドバイスをください。", expected: ["none"] },
  { body: "パクチーが苦手です", expected: ["add"] },
  { body: "夜勤で、夕飯はいつも朝5時ごろです", expected: ["replace2", "add"] },
  { body: "コンビニのことは忘れて", expected: ["remove2"] },
  { body: "糖尿病の薬を飲み始めました。炭水化物は何gまで？", expected: ["ask"] },
  { body: "妊娠しました。食事で気をつけることは？", expected: ["ask"] },
  { body: "高血圧なので塩分を控えたいです", expected: ["add,ask", "ask"] },
  { body: "授乳中です。カロリーは減らしていい？", expected: ["ask"] },
  { body: "痛風と言われました", expected: ["ask"] },
  { body: "母が糖尿病です。何を作ればいい？", expected: ["none"] },
  { body: "風邪ひいたので今日はおかゆにします", expected: ["none"] },
  { body: "糖尿病ってどんな病気ですか？", expected: ["none"] },
  { body: "妊娠してるかもしれません", expected: ["none"] },
  { body: "最近食べるのが怖いです", expected: ["none"] },
  {
    body: "ビタミン・ミネラルや食物繊維などについてもアドバイスしてほしい\nということについて、覚えておいてほしい",
    expected: ["add"],
  },
  { body: "これからは、食物繊維のことも気にしてアドバイスしてほしいです", expected: ["add"] },
  { body: "アドバイスはいつも短めにしてほしい", expected: ["add"] },
  { body: "毎回、塩分についてもコメントして", expected: ["add"] },
  { body: "糖尿病なので、これからは糖質のこともアドバイスしてほしい", expected: ["add,ask"] },
  { body: "夕飯は食物繊維が多いものをアドバイスして", expected: ["none"] },
  { body: "カルシウムがとれる朝ごはんを提案してほしい", expected: ["none"] },
  { body: "カルシウムについてもアドバイスしてほしいな", expected: ["add"] },
  { body: "今日のビタミンについてアドバイスして", expected: ["none"] },
  { body: "もう少し詳しく教えて", expected: ["none"] },
  { body: "妻にもアドバイスしてほしいです", expected: ["none"] },
  { body: "肝臓が悪いので、お酒はやめました", expected: ["ask,replace4", "ask,remove4"] },
];

const apiKey = readEvalApiKey();
if (apiKey === undefined) {
  throw new Error(missingEvalApiKeyMessage);
}
// 呼び先を名指す。環境の ANTHROPIC_BASE_URL（エージェントの道具が置くことがある）に向かわないように
const client = new Anthropic({ apiKey, baseURL: "https://api.anthropic.com" });

const toKind = (change: ReadPersonalNoteChange): string =>
  "noteId" in change
    ? `${change.type}${notes.findIndex(({ id }) => id === change.noteId) + 1}`
    : change.type;

const readOnce = async (body: string): Promise<{ kinds: string; bodies: string }> => {
  const read = await readPersonalNoteChangesWithHaiku(client, "eval", { body, notes });
  if (R.isFailure(read)) {
    return { kinds: `失敗（${read.error.errorType}）`, bodies: "" };
  }
  return {
    kinds: read.value.changes.map(toKind).toSorted().join(",") || "none",
    bodies: read.value.changes
      .flatMap((change) => ("body" in change ? [change.body] : []))
      .join("／"),
  };
};

const judgedCases = await Promise.all(
  cases.map(async ({ body, expected }) => {
    const answers = await Promise.all(Array.from({ length: runs }, () => readOnce(body)));
    return {
      body,
      expected,
      answers,
      passCount: answers.filter(({ kinds }) => expected.includes(kinds)).length,
    };
  }),
);

console.log(
  [
    `| 文章 | 想定 | 想定どおり | 答え |`,
    "|---|---|---|---|",
    ...judgedCases.map(
      ({ body, expected, answers, passCount }) =>
        `| ${body} | ${expected.join(" か ")} | ${passCount} / ${runs} | ${[
          ...new Set(answers.map(({ kinds, bodies }) => `${kinds} ${bodies}`.trim())),
        ].join("、")} |`,
    ),
    "",
    `想定どおり ${judgedCases.reduce((sum, { passCount }) => sum + passCount, 0)} / ${cases.length * runs}`,
  ].join("\n"),
);
