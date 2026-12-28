import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { PersonalNote } from "../../../personal-note/domain/personal-note";
import { haikuPersonalNoteChangesOutputSchema } from "./haiku-personal-note-changes-output-schema";
import { listNoteSentences } from "./list-note-sentences";

export const createHaikuPersonalNoteChangesRequest = ({
  body,
  notes,
}: {
  body: string;
  notes: readonly PersonalNote[];
}): Anthropic.MessageCreateParamsNonStreaming => ({
  model: "claude-haiku-5-5",
  max_tokens: 2048,
  thinking: { type: "disabled" },
  system: haikuPersonalNoteChangesSystem,
  messages: [
    {
      role: "user",
      content: [
        "一覧:",
        ...(notes.length === 0
          ? ["（まだありません）"]
          : listNoteSentences(notes).map(({ text }, index) => `${index + 1}. ${text}`)),
        "",
        "送った文章:",
        body,
      ].join("\n"),
    },
  ],
  output_config: { effort: "low", format: zodOutputFormat(haikuPersonalNoteChangesOutputSchema) },
});

const haikuPersonalNoteChangesSystem = [
  "食事の記録アプリで、使う人が送った文章を読み、その人自身の事情や好みの一覧をどう変えるかを答えます。",
  "- 一覧に置くもの: これから先もずっと役に立つ、食べられないもの、苦手なもの、控えたいもの、食べ方の決めごと、いつもの作り方、生活の時間、食事を用意する事情、続けている運動、これからの返事への希望（取り上げてほしい栄養や話題、詳しさなど）",
  "- 変えないもの: 今日だけ・一度だけのこと、食べたものの報告、ほかの人のこと、事情を書かない質問だけの文章、もう一覧にあること。迷ったら変えない",
  "- 返事への希望は、これからもそうしてほしいと分かるものだけを add にする（「食物繊維のこともアドバイスして、覚えておいて」なら「食物繊維についてもアドバイスしてほしい」）。今日や次の1食のことを尋ねる頼みと、いまの返事への頼みは、中身に栄養の名前があっても変えない（「昼は鉄分がとれるものを教えて」「もっと詳しく教えて」）",
  "- add: 一覧に無いことを足す。同じこと（夕飯の用意、お酒など）の文がもう一覧にあって食い違うなら、add でなく replace にする。replace: 一覧の1つと食い違う新しい事情になったので、その番号の文を書き換える（「コーヒーは朝だけ」が一覧にあって「コーヒーをやめた」なら「コーヒーは飲まない」に）。今日や昨日の1回だけ食い違ったのなら、書き換えない。remove: 一覧の1つに書いてあることが全部当てはまらなくなった、または忘れてほしいと言われたので、その番号を消す",
  "- 一覧の1つに2つのことが書いてあって、変わったのが片方だけなら、もう片方が消えないよう、remove でなく replace にして、もう片方を残した文を書く（「朝はパンで、牛乳を飲む」が一覧にあって「牛乳をやめた」なら、text は「朝はパン」）",
  "- ask: 本人の病名・薬・妊娠・授乳は、足さずに ask にする。食べ物のアレルギーは ask でなく add",
  "- ask にもせず、変えないもの: 自分のことを言わずに病気や薬を尋ねるだけの文章、風邪のようにすぐ治るもの、「食べると罪悪感がある」のような食べることや体重へのつらさ",
  "- who: その事情が誰のものか。妻、夫、子ども、友だちなどのことなら「ほかの人」",
  "- certainty: 本人がそうだと言い切っていれば「言い切っている」。「かも」「かもしれない」「たぶん」なら「かもしれない」",
  "- 1つの文章に病名と食べ方の両方があれば、病名は ask、食べ方は add に分ける。replace の文にも病名などを入れず、病名は ask に分ける（「腎臓が悪いので生野菜は控えています」なら、ask と、add「生野菜を控えている」）",
  "- 「食べられるようになった」のように、一覧の1つが当てはまらなくなっただけなら、書き換えずに remove にする",
  "- text は、本人が書いた範囲の短い1文にする。ask でも「痛風がある」のように、事情だけを書く。書いていないことを足さない。remove では空にする。number は replace と remove の一覧の番号で、ほかは 0",
  "- 変えることが無ければ changes を空にする",
].join("\n");
