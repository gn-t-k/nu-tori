import type { LearnArticle } from "../learn-article";
import { BalanceFigure } from "./estimate/balance-figure";
import { FormulaCalculator } from "./estimate/formula-calculator";
import { RecordCalculator } from "./estimate/record-calculator";
import { WeeklyAverageFigure } from "./estimate/weekly-average-figure";

export const estimate: LearnArticle = {
  slug: "estimate",
  question: "1日の消費カロリーは計算できる？メンテナンスカロリーを体重の記録で出す方法",
  description:
    "1日の消費カロリー（メンテナンスカロリー）は、式だけでは正確に分かりません。式で最初の目安を出し、3週間の食べたカロリーと体重の記録から自分の値を計算する方法を、図と計算の欄つきで説明します。",
  Lead: () => (
    <>
      <p>
        1日に使うカロリーは、身長や体重から計算できます。同じだけ食べれば体重が変わらないので、メンテナンスカロリーとも呼びます。ただ、体質やふだんの動き方は人それぞれで、計算どおりにならないこともあります。まずは今日の計算を仮の目安にして、3週間分の食事と体重の記録から、自分の数字を出し直しましょう。
      </p>
      <script src="/learn-calculator.js" defer />
    </>
  ),
  claims: [
    {
      heading: "今日は計算で目安を出す",
      Research: () => (
        <>
          <FormulaCalculator />
          <p>
            ふだんの自分に近い棒を1つ選びます。迷ったら少ないほうにします。計算の答えは、実際と 10%
            以上ずれる人もいます。
          </p>
          <details class="learn-details">
            <summary>計算の式を見る</summary>
            <p>
              じっとしていても使うカロリー（基礎代謝）を下の式で出します。これに、ほぼ座るなら
              1.40、立つ・歩くことも多ければ 1.55、よく動くなら 1.70
              を掛けます。「痩せるために食べる量」は、週に体重の 0.5% 減る分を引き、女性 1,200
              kcal・男性 1,500 kcal より下げません。
            </p>
            <ul class="learn-formula">
              <li>男性: 10 × 体重 kg ＋ 6.25 × 身長 cm − 5 × 年齢 ＋ 5</li>
              <li>女性: 10 × 体重 kg ＋ 6.25 × 身長 cm − 5 × 年齢 − 161</li>
            </ul>
          </details>
        </>
      ),
    },
    {
      heading: "少なめに食べて3週間記録する",
      Research: () => (
        <>
          <p>
            上の「痩せるために食べる量」は、1週間に体重の 0.5%
            くらい減るペースの数字です。たとえば、上の例のAさん（座り仕事の男性）は 1,970 kcal
            と出たので、切りよく 2,000 kcal を目標にしました。
          </p>
          <p>その間、次の2つを毎日記録します。</p>
          <ul>
            <li>
              食べたカロリーは、市販品なら裏の表示を見ます。自炊や外食は、食事記録アプリで近いメニューを探します。飲み物やお菓子も入れます。
            </li>
            <li>体重は、朝起きてトイレのあと、食べる前に量ります。</li>
          </ul>
          <p>
            ざっくりでも、この先もずっと同じ付け方なら、自分の記録に合う目標を出せます。記録できない日は飛ばして、記録できた日の平均を使います。
          </p>
        </>
      ),
    },
    {
      heading: "3週間の記録で自分の値を出す",
      Research: () => (
        <>
          <p>
            食べた量と体重の変化から、自分の消費カロリーを逆算できます。体重が減らなくても、そのまま数字を入れれば大丈夫です。
          </p>
          <RecordCalculator />
          <WeeklyAverageFigure caption="Aさんの3週間の体重です。毎朝上下するので、1週目と3週目の平均を比べます。" />
          <BalanceFigure caption="食べた量に、体脂肪などから使われた分を足すと、消費カロリーになります。" />
          <p>
            「次に食べる量」が、これからの目標です。体重が減ると消費カロリーも減るので、減り方が遅くなったら、新しい3週間分で計算し直します。
          </p>
          <details class="learn-details">
            <summary>計算のしかたを見る</summary>
            <p>
              体重 1 kg は約 7,700 kcal
              として計算します。ただ、体脂肪が少ない人ではこれより少ないことがあります。Aさんは平均体重が
              0.6 kg 減りました。
            </p>
            <ul class="learn-formula">
              <li>0.6 × 7,700 ＝ 4,620 kcal</li>
              <li>4,620 ÷ 14 ＝ 330 kcal</li>
              <li>2,000 ＋ 330 ＝ 2,330 kcal</li>
            </ul>
            <p>
              1週目の真ん中（4日目）から3週目の真ん中（18日目）までが14日なので、14
              で割ります。体重が増えたときは、足す代わりに引きます。
            </p>
          </details>
        </>
      ),
    },
  ],
  introduction: {
    heading: "記録と計算をアプリに任せるなら",
    Content: () => (
      <p>
        nu-tori は、体重の変化に合わせて、1日に食べる量の目安を毎週自動で見直す iPhone
        アプリです。食事の写真か文章を送るとカロリーを出します。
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
    {
      claim: "体重を減らす速さの目安（1週間に体重の 0.5〜1%）",
      citation:
        "Helms ER, Aragon AA, Fitschen PJ. Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. J Int Soc Sports Nutr. 2014;11:20（1週間に 0.5〜1%）。",
      url: "https://doi.org/10.1186/1550-2783-11-20",
      linkLabel: "doi:10.1186/1550-2783-11-20",
    },
    {
      claim: "減らすときに食べる量の下限（女性 1,200 kcal・男性 1,500 kcal）",
      citation:
        "Jensen MD, et al. 2013 AHA/ACC/TOS guideline for the management of overweight and obesity in adults. Circulation. 2014;129(25 Suppl 2):S102-S138（女性に 1,200〜1,500 kcal、男性に 1,500〜1,800 kcal）。",
      url: "https://doi.org/10.1161/01.cir.0000437739.71477.ee",
      linkLabel: "doi:10.1161/01.cir.0000437739.71477.ee",
    },
  ],
  decidedByNuTori: [],
};
