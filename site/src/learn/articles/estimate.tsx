import type { LearnArticle } from "../learn-article";
import { FormulaCalculator } from "./estimate/formula-calculator";

export const estimate: LearnArticle = {
  slug: "estimate",
  question: "消費カロリー計算｜メンテナンスカロリーと痩せる目安",
  description:
    "性別・年齢・身長・体重を入れるだけで、1日の消費カロリーやメンテナンスカロリーと、痩せるために今日から食べる目安がすぐ出せます。痩せる速さや気をつけること、3週間の記録で出し直す理由もまとめました。",
  Lead: () => (
    <>
      <p>
        {
          "痩せるには、1日の消費カロリーより少なく食べます。同じだけ食べると体重は変わらず、この量をメンテナンスカロリーともいいます。"
        }
      </p>
      <script src="/learn-calculator.js" defer />
    </>
  ),
  claims: [
    {
      heading: "1. 今日から食べる量を計算する",
      Research: () => (
        <>
          <p>
            {"下の欄に自分の数字を入れて、生活に近い目安を見ます。迷ったら近いほうで大丈夫です。"}
          </p>
          <FormulaCalculator />
        </>
      ),
    },
    {
      heading: "2. 痩せる速さと気をつけること",
      Research: () => (
        <>
          <p>
            {
              "痩せるために食べる量は、1週間に体重の 0.5% 落とす目安です。78 kg なら1日に約 430 kcal（ご飯茶わん2杯弱）減らし、1か月で約 1.7 kg 減る計算です。1,970 なら 2,000 kcal など、きりのいい数字で大丈夫です。"
            }
          </p>
          <p>
            {
              "女性は 1,200、男性は 1,500 kcal より減らさないでください。鉄やカルシウムなど大切な栄養が足りなくなりやすいからです。妊娠中・授乳中、痩せ気味の方、成長期の子どもはこの計算でのダイエットを控えてください。"
            }
          </p>
          <details class="learn-details">
            <summary>{"計算の式を見る"}</summary>
            <p>
              {
                "まず、じっとしていても体が使うカロリー（基礎代謝）を Mifflin-St Jeor の式で出します。"
              }
            </p>
            <ul class="learn-formula">
              <li>{"男性：10×体重kg + 6.25×身長cm − 5×年齢 + 5"}</li>
              <li>{"女性：10×体重kg + 6.25×身長cm − 5×年齢 − 161"}</li>
            </ul>
            <p>
              {
                "この基礎代謝に、ふだんの動きに合わせた数を掛けて、1日の消費カロリーの目安を出します。"
              }
            </p>
            <ul>
              <li>{"1.40：ほとんど座って過ごす方"}</li>
              <li>{"1.55：座る仕事が中心で、通勤や家事などで立ったり歩いたりもする方"}</li>
              <li>
                {
                  "1.70：建設の仕事のように体を使う方や、座る仕事でも毎日1時間ほど走る・自転車をこぐなどの運動をする方"
                }
              </li>
            </ul>
            <p>
              {
                "「痩せるために食べる量」は、1週間に体重の 0.5〜1% という目安のうち、ゆっくりな 0.5%（1か月30日で体重の約 2%）を使って計算しています。体重 1 kg を約 7,700 kcal として1日あたりに減らす量を出しており、体重 60 kg なら1日約 330 kcal（1か月で約 1.3 kg）、78 kg なら約 430 kcal（1か月で約 1.7 kg）を引きます。"
              }
            </p>
            <p>
              {
                "ご飯は 100 g で 156 kcal なので、茶わん1杯を 150 g とすると約 230 kcal になります。"
              }
            </p>
          </details>
        </>
      ),
    },
    {
      heading: "3. 3週間の記録で消費カロリーを出し直す",
      Research: () => (
        <>
          <p>
            {
              "計算の数字は実際と 10% を超えてずれる人もいます。2,000 kcal なら 200 kcal を超える差です。3週間、食事と体重を記録すれば出し直せます。"
            }
          </p>
          <p>
            <a href="/learn/expenditure-record">{"3週間の記録で出し直す方法へ"}</a>
          </p>
        </>
      ),
    },
  ],
  introduction: {
    heading: "iPhone アプリ nu-tori",
    Content: () => (
      <>
        <p>
          {
            "食事の写真か文章を送るとカロリーを推定し、体重の変化に合わせて1日の目安を毎週自動で見直します。"
          }
        </p>
      </>
    ),
  },
  closing: {
    sourcesSummary: "参考にした資料を見る（9件）",
    sourcesPreface: "このページの計算や目安は、以下の資料をもとにしています。",
    disclaimer:
      "このページは医師の診断や治療の代わりになりません。持病のある方は医師に相談してください。",
  },
  sources: [
    {
      claim: "基礎代謝を出す計算式（Mifflin-St Jeor の式）",
      citation:
        "Mifflin MD, St Jeor ST, et al. A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr. 1990;51(2):241-247.",
      url: "https://doi.org/10.1093/ajcn/51.2.241",
      linkLabel: "doi:10.1093/ajcn/51.2.241",
    },
    {
      claim: "計算式で出た目安と実際の消費カロリーのずれ",
      citation:
        "Frankenfield D, Roth-Yousey L, Compher C. Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review. J Am Diet Assoc. 2005;105(5):775-789.",
      url: "https://doi.org/10.1016/j.jada.2005.02.005",
      linkLabel: "doi:10.1016/j.jada.2005.02.005",
    },
    {
      claim: "ふだんの動きに合わせて基礎代謝に掛ける数",
      citation:
        "FAO/WHO/UNU. Human energy requirements. FAO Food and Nutrition Technical Report Series 1. 2004",
      url: "https://www.fao.org/4/y5686e/y5686e07.htm",
      linkLabel: "FAO の第5章",
    },
    {
      claim: "食べたカロリーと体重の変化の関係",
      citation:
        "Hall KD, Heymsfield SB, Kemnitz JW, et al. Energy balance and its components: implications for body weight regulation. Am J Clin Nutr. 2012;95(4):989-994.",
      url: "https://doi.org/10.3945/ajcn.112.036350",
      linkLabel: "doi:10.3945/ajcn.112.036350",
    },
    {
      claim: "体重 1 kg を約 7,700 kcal として計算する根拠",
      citation:
        "Wishnofsky M. Caloric equivalents of gained or lost weight. Am J Clin Nutr. 1958;6(5):542-546",
      url: "https://doi.org/10.1093/ajcn/6.5.542",
      linkLabel: "doi:10.1093/ajcn/6.5.542",
    },
    {
      claim: "痩せるために体重を減らす速さの目安（1週間に体重の 0.5〜1%）",
      citation:
        "Helms ER, Aragon AA, Fitschen PJ. Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. J Int Soc Sports Nutr. 2014;11:20",
      url: "https://doi.org/10.1186/1550-2783-11-20",
      linkLabel: "doi:10.1186/1550-2783-11-20",
    },
    {
      claim: "1日に食べる量の下限（女性 1,200 kcal、男性 1,500 kcal）",
      citation:
        "Jensen MD, et al. 2013 AHA/ACC/TOS guideline for the management of overweight and obesity in adults. Circulation. 2014;129(25 Suppl 2):S102-S138",
      url: "https://doi.org/10.1161/01.cir.0000437739.71477.ee",
      linkLabel: "doi:10.1161/01.cir.0000437739.71477.ee",
    },
    {
      claim:
        "食べる量を減らしすぎると栄養が足りなくなりやすいこと、妊娠中・授乳中の人は減量に向かないこと",
      citation:
        "NHLBI. The Practical Guide: Identification, Evaluation, and Treatment of Overweight and Obesity in Adults. NIH Publication No. 00-4084. 2000",
      url: "https://www.nhlbi.nih.gov/files/docs/guidelines/prctgd_c.pdf",
      linkLabel: "NHLBI の手引き（PDF）",
    },
    {
      claim: "ご飯のカロリー（100 g あたり 156 kcal）",
      citation: "文部科学省. 日本食品標準成分表（八訂）増補2023年. 食品番号 01088",
      url: "https://fooddb.mext.go.jp/details/details.pl?ITEM_NO=1_01088_7",
      linkLabel: "食品成分データベース",
    },
  ],
  decidedByNuTori: [],
};
