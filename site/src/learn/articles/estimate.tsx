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
        式に身長や体重を入れると数字は出ます。でも、体が実際に使うカロリーは人によって違います。3週間の「食べたカロリー」と「体重」の記録から自分の値を出せます。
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
          <p>下の欄に数字を入れると目安が出ます。</p>
          <FormulaCalculator />
          <FormulaFigure caption="説明用に作ったAさん（30歳・172 cm・78 kg の男性）の例です。動きの多さの選び方だけで、目安が大きく変わります。" />
          <p>式の答えから 10% を超えてずれる人もいます。出発点として使います。</p>
          <details class="learn-details">
            <summary>計算の式を見る</summary>
            <p>じっとしていても呼吸や体温に使うカロリーが基礎代謝です。下の式で出します。</p>
            <ul class="learn-formula">
              <li>男性: 10 × 体重 kg ＋ 6.25 × 身長 cm − 5 × 年齢 ＋ 5</li>
              <li>女性: 10 × 体重 kg ＋ 6.25 × 身長 cm − 5 × 年齢 − 161</li>
            </ul>
            <p>動きの多さの数を掛けます。座りがち・軽めは 1.40〜1.69、活動的は 1.70〜1.99 です。</p>
            <p>Aさんの式です。</p>
            <ul class="learn-formula">
              <li>10 × 78 ＋ 6.25 × 172 − 5 × 30 ＋ 5 ＝ 1,710 kcal</li>
            </ul>
          </details>
        </>
      ),
    },
    {
      heading: "3週間後に記録から自分の値を計算します",
      Research: () => (
        <>
          <p>
            1日の消費カロリーと同じ量を食べると、体重は変わりません。その量を「メンテナンスカロリー」とも呼びます。食べた量が少ないと、足りない分だけ体重が減ります。
          </p>
          <ol>
            <li>3週間、食べたカロリーと毎朝の体重を記録します</li>
            <li>1週目と3週目の平均体重を出します</li>
            <li>下の欄に入れます</li>
          </ol>
          <RecordCalculator />
          <WeeklyAverageFigure caption="Aさんの3週間の体重です。毎朝上下するので、1週間の平均どうしを比べます。" />
          <BalanceFigure caption="Aさんが食べた分と、体に蓄えた分から出た分を足すと、消費カロリーになります。" />
          <p>
            記録の付け方は3週間そろえます。毎日同じだけの書き忘れなら困らず、日によって変わると計算がぶれます。
          </p>
          <details class="learn-details">
            <summary>計算のしかたを見る</summary>
            <p>
              体重 1 kg は約 7,700 kcal
              とみなされます。これは目安で、体脂肪の少ない人ではもっと少ないとみられています。
            </p>
            <p>Aさんは1日平均 2,000 kcal 食べ、平均体重が 0.6 kg 減りました。</p>
            <ul class="learn-formula">
              <li>0.6 × 7,700 ＝ 4,620 kcal</li>
              <li>4,620 ÷ 14 ＝ 330 kcal</li>
              <li>2,000 ＋ 330 ＝ 2,330 kcal</li>
            </ul>
            <p>
              14
              で割るのは、1週目の真ん中から3週目の真ん中までが14日だからです。体重が増えたときは、最後に足す代わりに引きます。
            </p>
          </details>
        </>
      ),
    },
    {
      heading: "体重が減ったら計算し直します",
      Research: () => (
        <>
          <p>
            体重が減ると消費カロリーも減ります。Aさんが 72 kg まで減ると、式の目安は1日約 80 kcal
            減ります。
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
        は、体重の変化に合わせて、1日に食べる量の目安を毎週自動で見直すアプリです。食事の写真か文章を送るとカロリーを出します。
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
