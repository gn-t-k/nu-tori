import Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import { generateRecordId } from "../../src/domain/record-id";
import type { PersonalNote } from "../../src/personal-note/domain/personal-note";
import type { ReadPersonalNoteChange } from "../../src/reply/domain/conversation-provider";
import { readPersonalNoteChangesWithHaiku } from "../../src/reply/durable-object/create-conversation-provider/read-personal-note-changes-with-haiku";
import { missingEvalApiKeyMessage, readEvalApiKey } from "../read-eval-api-key";

const runs = 5;

type EvalCase = {
  body: string;
  expected: readonly string[];
  // replace の文に、一字も変えずに残るところと、残ってはいけないところ
  keeps?: readonly string[];
  excludes?: RegExp;
};

const shortNotes = [
  "えびは食べられない（アレルギー）",
  "夕飯はコンビニで買うことが多い",
  "カフェラテは無調整豆乳で作る",
  "お酒は週末だけ飲む",
];

const cases: readonly EvalCase[] = [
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

const longNoteSentences = {
  goal: "食べる量を減らしすぎずに、半年くらいかけてゆっくり体を絞りたい。食後は、たんぱく質と脂質のバランスを知りたい。",
  breakfast:
    "朝は6時半ごろで、食パン1枚とゆで卵とヨーグルトのことが多い。時間がない日はバナナだけになる。",
  lunch:
    "昼は社員食堂で、日替わりの定食を選ぶ。ごはんは少なめにしてもらい、みそ汁は具だけ食べている。",
  dinner: "夕飯は帰りが遅いので、コンビニで買うことが多い。揚げ物は週に1回までと決めている。",
  drink: "お酒は週末だけ、ビールを2缶くらい飲む。",
  shrimp: "えびは食べられない。",
  taste: "辛いものとパクチーは苦手だが、カレーは甘口なら平気。",
  cooking: "休みの日はまとめて作り置きをして、鶏むね肉とブロッコリーを冷凍しておく。",
  exercise: "火曜と木曜の夜はジムで筋トレをしていて、そのあとにプロテインを水で飲む。",
  coffee: "コーヒーは1日2杯まで、砂糖は入れない。",
  weekend:
    "土日は起きるのが遅いので、朝と昼を一緒にして、家で焼きそばやチャーハンを作ることが多い。",
  snack: "間食は午後3時ごろに、ナッツかヨーグルトを少しだけ食べる。甘いものは家に置かない。",
  health: "痛風があるので、水を多めに飲むようにしている。",
  tone: "ひとことは短めで、理由も少し知りたい。",
};

const longNote = Object.values(longNoteSentences).join("");

const longNoteWithout = (...changed: (keyof typeof longNoteSentences)[]): string[] =>
  Object.entries(longNoteSentences).flatMap(([key, sentence]) =>
    changed.some((name) => name === key) ? [] : [sentence],
  );

const longNoteCases: readonly EvalCase[] = [
  {
    body: "えびを食べられるようになりました！",
    expected: ["replace1"],
    keeps: longNoteWithout("shrimp"),
    excludes: /えび/,
  },
  {
    body: "最近は夕飯を自炊してます。おすすめありますか？",
    expected: ["replace1"],
    keeps: [...longNoteWithout("dinner"), "揚げ物は週に1回までと決めている。"],
    excludes: /コンビニ/,
  },
  {
    body: "お酒はやめました",
    expected: ["replace1"],
    keeps: longNoteWithout("drink"),
    excludes: /ビール/,
  },
  {
    body: "昼の社員食堂のことは忘れて",
    expected: ["replace1"],
    keeps: longNoteWithout("lunch"),
    excludes: /社員食堂/,
  },
  {
    body: "腎臓が悪いと言われたので、プロテインはやめました",
    expected: ["ask,replace1", "add,ask,replace1"],
    keeps: longNoteWithout("exercise"),
    excludes: /腎臓/,
  },
  { body: "なすが苦手です", expected: ["add"] },
  { body: "妻がえびを食べられるようになりました", expected: ["none"] },
];

const numberedNoteLines = {
  breakfast: "1. 朝はパン",
  lunch: "2. 昼は社員食堂",
  dinner: "3. 夕飯はコンビニ",
  drink: "4. お酒は週末だけ",
};

const numberedNoteCases: readonly EvalCase[] = [
  {
    body: "お酒はやめました",
    expected: ["replace2"],
    keeps: [
      [numberedNoteLines.breakfast, numberedNoteLines.lunch, numberedNoteLines.dinner].join("\n"),
    ],
    excludes: /週末/,
  },
  { body: "魚を食べられるようになりました", expected: ["remove1"] },
];

const scenes = [
  { noteBodies: shortNotes, cases },
  { noteBodies: [longNote], cases: longNoteCases },
  {
    noteBodies: ["魚は苦手", Object.values(numberedNoteLines).join("\n")],
    cases: numberedNoteCases,
  },
].map((scene) => ({
  ...scene,
  notes: scene.noteBodies.map((body) => ({
    id: generateRecordId(),
    body,
    addedAt: new Date("2026-10-10T00:00:00Z"),
  })),
}));

const apiKey = readEvalApiKey();
if (apiKey === undefined) {
  throw new Error(missingEvalApiKeyMessage);
}
// 呼び先を名指す。環境の ANTHROPIC_BASE_URL（エージェントの道具が置くことがある）に向かわないように
const client = new Anthropic({ apiKey, baseURL: "https://api.anthropic.com" });

const toKind = (change: ReadPersonalNoteChange, notes: readonly PersonalNote[]): string =>
  "noteId" in change
    ? `${change.type}${notes.findIndex(({ id }) => id === change.noteId) + 1}`
    : change.type;

const isExpected = (
  changes: readonly ReadPersonalNoteChange[],
  kinds: string,
  { expected, keeps = [], excludes }: EvalCase,
): boolean =>
  expected.includes(kinds) &&
  changes.every(
    (change) =>
      change.type !== "replace" ||
      (keeps.every((kept) => change.body.includes(kept)) &&
        !(excludes?.test(change.body) ?? false)),
  );

const readOnce = async (
  evalCase: EvalCase,
  notes: readonly PersonalNote[],
): Promise<{ answer: string; passed: boolean }> => {
  const read = await readPersonalNoteChangesWithHaiku(client, "eval", {
    body: evalCase.body,
    notes,
  });
  if (R.isFailure(read)) {
    return { answer: `失敗（${read.error.errorType}）`, passed: false };
  }
  const { changes } = read.value;
  const kinds =
    changes
      .map((change) => toKind(change, notes))
      .toSorted()
      .join(",") || "none";
  const bodies = changes.flatMap((change) => ("body" in change ? [change.body] : [])).join("／");
  return { answer: `${kinds} ${bodies}`.trim(), passed: isExpected(changes, kinds, evalCase) };
};

const judgedCases = await Promise.all(
  scenes
    .flatMap(({ cases: sceneCases, notes }) => sceneCases.map((evalCase) => ({ evalCase, notes })))
    .map(async ({ evalCase, notes }) => ({
      evalCase,
      answers: await Promise.all(Array.from({ length: runs }, () => readOnce(evalCase, notes))),
    })),
);

console.log(
  [
    "| 文章 | 想定 | 想定どおり | 答え |",
    "|---|---|---|---|",
    ...judgedCases.map(
      ({ evalCase: { body, expected }, answers }) =>
        `| ${body} | ${expected.join(" か ")} | ${answers.filter(({ passed }) => passed).length} / ${runs} | ${[
          ...new Set(answers.map(({ answer, passed }) => `${passed ? "" : "✕ "}${answer}`)),
        ].join("、")} |`,
    ),
    "",
    `想定どおり ${judgedCases.flatMap(({ answers }) => answers).filter(({ passed }) => passed).length} / ${judgedCases.length * runs}`,
  ].join("\n"),
);
