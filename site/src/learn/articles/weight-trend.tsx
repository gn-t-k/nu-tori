import type { LearnArticle } from "../learn-article";
import { TrendFigure } from "./weight-trend/trend-figure";

// 「nu-tori では」の決まりの文は、書いたときのサーバーのドメイン層のコードに合わせた（server/src/weight-trend/domain/compute-weight-trend/compute-weight-trend.ts）。サーバーで値や決まりを変えたら、同じ PR でここを直す
export const weightTrend: LearnArticle = {
  slug: "weight-trend",
  question: "体重が減らない？毎日の上下より傾向を見る",
  description:
    "体重計の数字は、脂肪が変わらなくても、食べた物や体の水分で毎日上下します。1日ごとの数字ではなく、毎朝の体重をならした傾向で見る理由と量り方を、研究をもとに説明します。",
  Lead: () => (
    <>
      <p>
        ダイエットを始めて毎朝体重を量っていると、昨日より 0.8 kg
        増えている朝があります。ちゃんと食事を控えていたのに、と不安になります。
      </p>
      <p>
        1日で増えたり減ったりした分のほとんどは、脂肪ではなく、食べた物や体の水分です。脂肪が 1 kg
        増えるには、消費カロリーより約 7,700 kcal
        多く食べる必要があり、1日で起きることはまずありません。体重は、1日ごとの数字ではなく、何日も続けて量った数字の傾向で見ます。
      </p>
      <p>
        nu-tori
        では、毎朝の体重をならした「体重の傾向」を体重の画面に線で表示し、1日の目安の見直しにもこの傾向を使います。
      </p>
    </>
  ),
  claims: [
    {
      heading: "体重計の数字は脂肪以外のもので毎日上下する",
      Research: () => (
        <>
          <p>
            体重計の数字には、脂肪や筋肉のほかに、胃や腸の中の食べ物と体の水分も含まれます。外食した翌朝は、体重計の数字が
            0.5〜1 kg 増えていることがあります。
          </p>
          <p>
            炭水化物は、体の中でグリコーゲンという形で蓄えられます。グリコーゲンは、その3〜4倍の重さの水と一緒に蓄えられるので、炭水化物を多く食べた翌日は水の分も体重が増え、控えると減ります。
          </p>
          <p>
            毎日体重を量った80人の記録を調べた研究では、体重は日曜と月曜に重く、平日のあいだに軽くなっていく1週間の波がありました。研究者は、週末と平日の体重の違いは体重が増えたしるしではなく、ふつうのことと考えるべきだとしています。
          </p>
        </>
      ),
    },
    {
      heading: "毎朝同じころに量ると変化が見えやすい",
      Research: () => (
        <>
          <p>
            体重を減らす取り組みに参加した人たちを6か月追った研究では、毎日体重を量った人は、量らない日もあった人より体重が平均で約
            6 kg
            多く減りました。毎日量った人は、食べる量に気を配るなどの行動もより多くとっていました。
          </p>
          <p>
            1日の中でも、食べたり飲んだりするたびに体重計の数字は変わります。比べるなら、毎日同じ条件で量った数字どうしを比べます。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            nu-tori
            は、毎朝同じころ、起きてトイレに行ったあと、食べる前に量ることをおすすめします。体重は
            nu-tori
            に入れても、ヘルスケアから読み込んでもかまいません。1日に何度か量った日は、nu-tori
            がその日の値を1つ選んで使います。
          </p>
        </>
      ),
    },
    {
      heading: "毎朝の体重をならすと傾向が見える",
      Research: () => (
        <>
          <p>
            1日ごとの上下は、何日分かの体重をならすと打ち消し合います。日によって 0.5 kg
            ほど上下していても、ならした線はなめらかに動き、脂肪が減っているかどうかが見えるようになります。
          </p>
          <TrendFigure caption="Aさんの、毎朝の体重（点）と体重の傾向（線）です。" />
        </>
      ),
      NuTori: () => (
        <>
          <p>
            nu-tori
            は、毎朝の体重をならして「体重の傾向」を出します。新しい日の体重が入るたびに、体重の傾向を、その日の体重との差の
            10%
            だけ近づけます。1日の数字が大きく跳ねても、体重の傾向が動くのはその1割なので、一時的な増減に振り回されません。量らなかった日は、前後の日の体重をつないで埋めます。
          </p>
          <p>
            毎週の1日の目安の見直しも、1日ごとの体重ではなく体重の傾向の変化で比べます。体重計の数字が一時的に増えても、1日の目安が大きく変わることはありません。
          </p>
        </>
      ),
    },
  ],
  sources: [
    {
      claim: "グリコーゲンが、その3〜4倍の重さの水と一緒に蓄えられること",
      citation:
        "Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss, excessive weight regain, and distortions in estimates of body composition. Am J Clin Nutr. 1992;56(1 Suppl):292S-293S.",
      url: "https://doi.org/10.1093/ajcn/56.1.292S",
      linkLabel: "doi:10.1093/ajcn/56.1.292S",
    },
    {
      claim: "体重に、週末に重く平日に軽くなる1週間の波があること",
      citation:
        "Orsama AL, Mattila E, Ermes M, et al. Weight rhythms: weight increases during weekends and decreases during weekdays. Obes Facts. 2014;7(1):36-47.",
      url: "https://doi.org/10.1159/000356147",
      linkLabel: "doi:10.1159/000356147",
    },
    {
      claim: "毎日体重を量った人のほうが、体重が多く減ったこと",
      citation:
        "Steinberg DM, Bennett GG, Askew S, Tate DF. Weighing every day matters: daily weighing improves weight loss and adoption of weight control behaviors. J Acad Nutr Diet. 2015;115(4):511-518.",
      url: "https://doi.org/10.1016/j.jand.2014.12.011",
      linkLabel: "doi:10.1016/j.jand.2014.12.011",
    },
  ],
  decidedByNuTori: ["毎朝の体重のならし方"],
};
