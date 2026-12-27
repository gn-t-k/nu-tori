import type { LearnArticle } from "../learn-article";
import { BalanceFigure } from "./estimate/balance-figure";
import { FormulaCalculator } from "./estimate/formula-calculator";
import { RecordCalculator } from "./estimate/record-calculator";
import { FormulaFigure } from "./estimate/formula-figure";
import { WeeklyAverageFigure } from "./estimate/weekly-average-figure";

export const estimate: LearnArticle = {
  slug: "estimate",
  question: "1日の消費カロリーは計算できる？メンテナンスカロリーを体重の記録で出す方法",
  description:
    "1日の消費カロリー（メンテナンスカロリー）は、式だけでは正確に分かりません。式で最初の目安を出し、3週間の食べたカロリーと体重の記録から自分の値を計算する方法を、図と計算の欄つきで説明します。",
  Lead: () => (
    <>
      <p>
        食べる量を決めたいとき、計算式に身長や体重を入れると消費カロリーの数字が出ます。しかし、身長・体重・年齢・性別が同じでも、体が実際に使うカロリーは人によって違います。どれだけ動くかの選び方だけでも、式の答えは約
        500 kcal 変わります。
      </p>
      <p>
        1日の消費カロリーは、式だけでは正確に分かりません。3週間の「食べたカロリー」と「体重」の記録から、自分の値を計算できます。
      </p>
      <ol>
        <li>今日: 式で最初の目安を出します</li>
        <li>3週間後: 記録から自分の値を計算します</li>
        <li>その後: 体重が減ったら計算し直します</li>
      </ol>
      <script src="/learn-calculator.js" defer />
    </>
  ),
  claims: [
    {
      heading: "今日は式で最初の目安を出します",
      Research: () => (
        <>
          <p>
            最初の目安を出す計算は2段だけです。じっとしていても呼吸や体温を保つことに使うカロリーを、基礎代謝といいます。
          </p>
          <p>1段目で、じっとしているときに使うカロリーを基礎代謝とみなして下の式で出します。</p>
          <ul class="learn-formula">
            <li>男性: 10 × 体重 kg ＋ 6.25 × 身長 cm − 5 × 年齢 ＋ 5</li>
            <li>女性: 10 × 体重 kg ＋ 6.25 × 身長 cm − 5 × 年齢 − 161</li>
          </ul>
          <p>
            2段目で動きの多さの数を掛けます。座りがちか軽く動く暮らしなら
            1.40〜1.69、活動的な暮らしなら 1.70〜1.99
            です。体を動かす分には、運動のほかに通勤や家事も入ります。
          </p>
          <FormulaCalculator />
          <p>説明用に作ったAさん（30歳・172 cm・78 kg・座り仕事の男性）で計算します。</p>
          <ul class="learn-formula">
            <li>10 × 78 ＋ 6.25 × 172 − 5 × 30 ＋ 5 ＝ 1,710 kcal</li>
          </ul>
          <p>1.40 と 1.69 を掛けた結果が下の図です。</p>
          <FormulaFigure caption="動きの多さの数の選び方だけで、目安が大きく変わります。" />
          <p>
            この式は、よく使われる式の中で、実際に測った値に近い人がいちばん多いです。それでも 10%
            を超えてずれる人がいます。だから、式の答えは出発点として使います。
          </p>
        </>
      ),
    },
    {
      heading: "3週間後に記録から自分の値を計算します",
      Research: () => (
        <>
          <p>
            食べたカロリーが消費カロリーより多いと体重は増え、少ないと減ります。1日の消費カロリーと同じ量を食べると体重は変わらず、その量を「メンテナンスカロリー」とも呼びます。食べた分が少ないと、足りない分は体に蓄えた分から出て、その分だけ体重が減ります。
          </p>
          <p>
            体重 1 kg は約 7,700 kcal
            とみなされます。この数字は目安で、体脂肪の少ない人ではもっと少ないとみられています。
          </p>
          <p>手順は次の5つです。</p>
          <ol>
            <li>3週間、食べたカロリーと毎朝の体重を記録します。</li>
            <li>1週目と3週目の平均体重の差を出します。</li>
            <li>出た値に 7,700 を掛けます。</li>
            <li>答えを 14 で割ります。</li>
            <li>食べたカロリーの1日平均に足します。</li>
          </ol>
          <p>
            体重が増えたときは、5で足す代わりに引きます。14
            で割るのは、1週目の真ん中から3週目の真ん中までが14日だからです。
          </p>
          <p>
            <a href="/learn/weight-trend">毎朝の体重は水分などで上下します</a>
            。1日ずつでなく、1週間の平均どうしを比べます。
          </p>
          <WeeklyAverageFigure caption="1週目と3週目の平均を比べると、上下する体重の変化が分かります。" />
          <p>
            上の図のAさんは食べたカロリーが1日平均 2,000 kcal でした。消費カロリーを計算します。
          </p>
          <ul class="learn-formula">
            <li>0.6 × 7,700 ＝ 4,620 kcal</li>
            <li>4,620 ÷ 14 ＝ 330 kcal</li>
            <li>2,000 ＋ 330 ＝ 2,330 kcal</li>
          </ul>
          <p>
            式では約 2,390〜2,890 kcal と幅がありましたが、記録から約 2,330 kcal
            と1つに決まりました。
          </p>
          <BalanceFigure caption="食べた分と体に蓄えた分から出た分の合計が、消費カロリーです。" />
          <RecordCalculator />
          <p>注意は1つ、記録の付け方を3週間そろえます。</p>
          <p>
            毎日同じだけ書き忘れても、計算した値も同じだけ低く出ます。その値を目安に同じ付け方で続ければ、食べる量はねらいからずれません。日によって書き忘れる量が変わると、計算がぶれます。
          </p>
        </>
      ),
    },
    {
      heading: "体重が減ったら計算し直します",
      Research: () => (
        <>
          <p>体重が減ると、消費カロリーも減ります。</p>
          <p>
            Aさんが 72 kg まで減ると、じっとしているときのカロリーは 1,710 から 1,650 kcal
            に下がります。1.40 を掛けた目安も約 2,390 から約 2,310 kcal になります。1日に約 80 kcal
            減る計算です。
          </p>
        </>
      ),
    },
  ],
  introduction: {
    heading: "この計算を毎週続けるなら",
    Content: () => (
      <p>
        nu-tori
        は、体重の変化に合わせて、1日に食べる量の目安を毎週自動で見直すアプリです。食事の写真か文章を送ると、おおよそのカロリーを出します。食べた量と体重から消費カロリーを計算し直す作業も、毎週代わりに行います。
      </p>
    ),
  },
  sources: [
    {
      claim: "安静時の消費カロリーの式",
      citation:
        "Mifflin MD, St Jeor ST, et al. A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr. 1990;51(2):241-247.",
      url: "https://doi.org/10.1093/ajcn/51.2.241",
      linkLabel: "doi:10.1093/ajcn/51.2.241",
    },
    {
      claim: "安静時の消費カロリーの計算式が実測値にどれだけ近いか",
      citation:
        "Frankenfield D, Roth-Yousey L, Compher C. Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review. J Am Diet Assoc. 2005;105(5):775-789.",
      url: "https://doi.org/10.1016/j.jada.2005.02.005",
      linkLabel: "doi:10.1016/j.jada.2005.02.005",
    },
    {
      claim: "基礎代謝に掛ける、動きの多さの係数",
      citation:
        "FAO/WHO/UNU. Human energy requirements. FAO Food and Nutrition Technical Report Series 1. 2004（表 5.3。座りがちか軽い活動は 1.40〜1.69、活動的は 1.70〜1.99）。",
      url: "https://www.fao.org/4/y5686e/y5686e07.htm",
      linkLabel: "FAO の第5章",
    },
    {
      claim: "体重が、食べたカロリーが体の消費したカロリーより多いと増え、少ないと減ること",
      citation:
        "Hall KD, Heymsfield SB, Kemnitz JW, et al. Energy balance and its components: implications for body weight regulation. Am J Clin Nutr. 2012;95(4):989-994.",
      url: "https://doi.org/10.3945/ajcn.112.036350",
      linkLabel: "doi:10.3945/ajcn.112.036350",
    },
    {
      claim: "体重 1 kg の増減を約 7,700 kcal とみなすこと",
      citation:
        "Wishnofsky M. Caloric equivalents of gained or lost weight. Am J Clin Nutr. 1958;6(5):542-546（1 ポンドを 3,500 kcal とする）。",
      url: "https://doi.org/10.1093/ajcn/6.5.542",
      linkLabel: "doi:10.1093/ajcn/6.5.542",
    },
    {
      claim:
        "体重 1 kg を減らすのに要るカロリーが、体脂肪の少ない人では 7,700 kcal より少ないと見積もられること",
      citation:
        "Hall KD. What is the required energy deficit per unit weight loss? Int J Obes. 2008;32(3):573-576.",
      url: "https://doi.org/10.1038/sj.ijo.0803720",
      linkLabel: "doi:10.1038/sj.ijo.0803720",
    },
    {
      claim: "体重が減ると、消費カロリーも減ること",
      citation:
        "Hall KD, Sacks G, Chandramohan D, et al. Quantification of the effect of energy imbalance on bodyweight. Lancet. 2011;378(9793):826-837.",
      url: "https://doi.org/10.1016/S0140-6736(11)60812-X",
      linkLabel: "doi:10.1016/S0140-6736(11)60812-X",
    },
  ],
  decidedByNuTori: [],
};
