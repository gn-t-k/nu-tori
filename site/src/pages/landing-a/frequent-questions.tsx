import { formatYen } from "../../format-yen";
import { subscriptionPrices } from "../../subscription-prices";
import { breakAtPhrases, removePhraseMarks } from "./break-at-phrases";
import { JsonScript } from "./json-script";

// 検索と AI は問いと答えの形の文を拾いやすいので、ほかの節に書いた事実を問いの形でも置く（#1193）。
// 答えは利用規約・特商法の表記・LP のほかの節と同じ事実だけを書き、料金は特定商取引法に基づく表記と同じ subscriptionPrices から読む
const frequentQuestions = [
  {
    question: "広告は|出ますか？",
    answer: "出ません。|アプリの|中に|広告は|ありません。",
  },
  {
    question: "無料体験が|終わると、|勝手に|課金されますか？",
    answer:
      "されません。|支払い方法の|登録なしで|始められて、|30日が|過ぎても|自動で|サブスクリプションには|なりません。|続けたい|ときにだけ、|月額か|年額を|選びます。",
  },
  {
    question: "料金は|いくらですか？",
    answer: `月額 ${formatYen(subscriptionPrices.monthlyYen)}、|年額 ${formatYen(subscriptionPrices.yearlyYen)}です|（税込）。|アカウントを|作ってから|30日は、|すべての|機能を|無料で|使えます。`,
  },
  {
    question: "写真を|撮り忘れたら、|どうすれば|いいですか？",
    answer: "「朝は|お茶漬けを|食べた」の|ように|書いて|送れば、|写真と|同じように|記録されます。",
  },
  {
    question: "食べていい量は、|どう|決まりますか？",
    answer:
      "毎週、|その週に|食べた量と|体重の|動きから|消費カロリーを|推定し直して、|目標に|あわせて|次の週の|量を|決め直します。",
  },
];

export const FrequentQuestions = () => (
  <dl class="lp-questions">
    {frequentQuestions.map(({ question, answer }) => (
      <div>
        <dt>{breakAtPhrases(question)}</dt>
        <dd>{breakAtPhrases(answer)}</dd>
      </div>
    ))}
  </dl>
);

// 見えている問いと答えと同じ文を、FAQPage の構造化データにする
export const FrequentQuestionsJsonLd = () => (
  <JsonScript
    type="application/ld+json"
    value={{
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: frequentQuestions.map(({ question, answer }) => ({
        "@type": "Question",
        name: removePhraseMarks(question),
        acceptedAnswer: { "@type": "Answer", text: removePhraseMarks(answer) },
      })),
    }}
  />
);
