import type { LearnArticle } from "../learn-article";
import { BalanceFigure } from "./estimate/balance-figure";
import { FormulaCalculator } from "./estimate/formula-calculator";
import { RecordCalculator } from "./estimate/record-calculator";
import { WeeklyAverageFigure } from "./estimate/weekly-average-figure";

export const estimate: LearnArticle = {
  slug: "estimate",
  question: "1日の消費カロリー（メンテナンスカロリー）の出し方｜計算の目安と3週間の記録で知る",
  description:
    "身長や体重から1日の消費カロリー（メンテナンスカロリー）と痩せるための食事の目安をすぐ計算できます。さらに3週間分の食事と体重の記録から自分の消費カロリーを見積もり、次に食べる量を決める手順までまとめました。",
  Lead: () => (
    <>
      <p>
        {
          "1日何 kcal 食べれば痩せるか。基準は消費カロリー（体重が変わらない量・メンテナンスカロリー）です。計算は実際と 10%（2,000 kcal で 200 kcal）を超えてずれる人もいるので、仮の量で3週間記録し、結果から出し直します。"
        }
      </p>
      <script src="/learn-calculator.js" defer />
    </>
  ),
  claims: [
    {
      heading: "1. 今日から食べる目安を出す",
      Research: () => (
        <>
          <p>{"数字を入れ、ふだんに近い動きを選びます。迷っても3週間後に直せます。"}</p>
          <FormulaCalculator />
          <p>
            {
              "食べる目安は週に体重の 0.5% 減らす計算です。例のAさんは 1,970 kcal を 2,000 kcal に丸めました。女性 1,200 kcal・男性 1,500 kcal より少なくしないでください。"
            }
          </p>
          <details class="learn-details">
            <summary>{"計算の式と目安の出し方"}</summary>
            <p>
              {"まず、じっとしていても使うカロリー（基礎代謝）を Mifflin-St Jeor の式で出します。"}
            </p>
            <ul class="learn-formula">
              <li>{"男性：10 × 体重(kg) + 6.25 × 身長(cm) − 5 × 年齢 + 5"}</li>
              <li>{"女性：10 × 体重(kg) + 6.25 × 身長(cm) − 5 × 年齢 − 161"}</li>
            </ul>
            <p>
              {"出た基礎代謝に、ふだんの動きに合わせた数を掛けて1日の消費カロリーの目安にします。"}
            </p>
            <ul>
              <li>{"ほとんど座って過ごす人：1.40"}</li>
              <li>{"立ったり歩いたりもする人：1.55"}</li>
              <li>{"体をよく動かす人：1.70"}</li>
            </ul>
            <p>
              {
                "痩せるために減らす速さは、1週間に体重の 0.5〜1% が目安です。このページでは 0.5% を使っており、体重 78 kg なら1日約 430 kcal にあたります。ただし、食べる量は女性 1,200 kcal・男性 1,500 kcal より少なくならないようにしています。"
              }
            </p>
          </details>
        </>
      ),
    },
    {
      heading: "2. 3週間、食事と体重を記録する",
      Research: () => (
        <>
          <ul>
            <li>
              {
                "食事：市販品は包みの栄養成分表示、自炊・外食は食事記録アプリで近い料理を探し、飲み物やお菓子も数えます。"
              }
            </li>
            <li>
              {
                "体重：朝起きてトイレのあと、食べる前に量ります。水分などで上下するので週の平均で比べます。"
              }
            </li>
            <li>
              {
                "コツ：数え落としが毎日同じなら消費カロリーも同じ分少なく出ます。同じ付け方で合わせればねらいどおりで、途中で変えるとずれます。"
              }
            </li>
            <li>
              {
                "抜けた日：できない日は飛ばし、できた日の平均を使えます（飛ばす日が多いほど当てになりません）。"
              }
            </li>
          </ul>
          <WeeklyAverageFigure />
        </>
      ),
    },
    {
      heading: "3. 3週間後、自分の消費カロリーと次の量を出す",
      Research: () => (
        <>
          <p>
            {
              "消費カロリーより少なく食べると足りない分が体脂肪などから使われて体重が減り、多く食べると増えます。"
            }
          </p>
          <BalanceFigure />
          <p>
            {
              "3週間の食事平均と1週目・3週目の平均体重（合計÷記録日数）を入れます。2週目の体重は使いません。体重が減らなくても増えても計算できます。"
            }
          </p>
          <RecordCalculator />
          <p>
            {
              "出た「次に食べる目安」で続けます（Aさんは約 1,900 kcal）。体重が減ると消費カロリーも減るため、ときどき新しい記録で計算し直します。"
            }
          </p>
          <details class="learn-details">
            <summary>{"記録からの計算のしかた"}</summary>
            <p>
              {
                "この計算では、体重 1 kg の変化を約 7,700 kcal として換算します。体脂肪が少ない人ではこれより少ないこともあるため、出た数字も次の記録で様子を見ながら使います。"
              }
            </p>
            <ul class="learn-formula">
              <li>{"減った体重 = 1週目の平均体重 − 3週目の平均体重"}</li>
              <li>{"1日の消費カロリー = 3週間の食事の1日平均 + 減った体重 × 7,700 ÷ 14"}</li>
            </ul>
            <p>
              {
                "記録は3週間（21日間）ですが、1週目の真ん中（4日目）から3週目の真ん中（18日目）までが 14 日間なので、14 で割って1日あたりを出します。3週目のほうが体重が増えていたときは、増えた重さを使って足す代わりに引きます。"
              }
            </p>
            <p>
              {
                "たとえばAさんは、3週間で1日平均 2,000 kcal 食べ、平均体重が 78.0 kg から 77.4 kg へ 0.6 kg 減りました。"
              }
            </p>
            <ul class="learn-formula">
              <li>{"0.6 × 7,700 = 4,620"}</li>
              <li>{"4,620 ÷ 14 = 330"}</li>
              <li>{"2,000 + 330 = 2,330"}</li>
            </ul>
            <p>{"こうして消費カロリーは約 2,330 kcal、次に食べる目安は約 1,900 kcal と出ます。"}</p>
          </details>
        </>
      ),
    },
  ],
  introduction: {
    heading: "アプリに任せたいときは",
    Content: () => (
      <p>
        {
          "毎日のカロリー調べや見直しが大変なら、iPhone アプリ「nu-tori」もあります。食事の写真や文章を送るとカロリーを推定し、体重の変化に合わせて1日に食べる目安を毎週自動で見直します。"
        }
      </p>
    ),
  },
  closing: {
    sourcesSummary: "根拠にした資料を見る（9件）",
    sourcesPreface: "このページの計算や説明は、以下の資料をもとにしています。",
    disclaimer:
      "このページの内容や計算結果は一般的な目安であり、医師の診断や治療の代わりになるものではありません。持病がある方は、食事を変える前に医師へ相談してください。",
  },
  sources: [
    {
      claim: "基礎代謝の計算式（Mifflin-St Jeor の式）",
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
      claim: "ふだんの動きの多さに合わせて掛ける数",
      citation:
        "FAO/WHO/UNU. Human energy requirements. FAO Food and Nutrition Technical Report Series 1. 2004",
      url: "https://www.fao.org/4/y5686e/y5686e07.htm",
      linkLabel: "FAO の第5章",
    },
    {
      claim: "食べたカロリーと消費カロリーの差と体重変化の関係",
      citation:
        "Hall KD, Heymsfield SB, Kemnitz JW, et al. Energy balance and its components: implications for body weight regulation. Am J Clin Nutr. 2012;95(4):989-994.",
      url: "https://doi.org/10.3945/ajcn.112.036350",
      linkLabel: "doi:10.3945/ajcn.112.036350",
    },
    {
      claim: "体重 1 kg の変化を約 7,700 kcal として計算すること",
      citation:
        "Wishnofsky M. Caloric equivalents of gained or lost weight. Am J Clin Nutr. 1958;6(5):542-546",
      url: "https://doi.org/10.1093/ajcn/6.5.542",
      linkLabel: "doi:10.1093/ajcn/6.5.542",
    },
    {
      claim: "体脂肪が少ない人では体重 1 kg あたりのカロリーがより少ないこと",
      citation:
        "Hall KD. What is the required energy deficit per unit weight loss? Int J Obes. 2008;32(3):573-576.",
      url: "https://doi.org/10.1038/sj.ijo.0803720",
      linkLabel: "doi:10.1038/sj.ijo.0803720",
    },
    {
      claim: "体重が減ると消費カロリーも減ること",
      citation:
        "Hall KD, Sacks G, Chandramohan D, et al. Quantification of the effect of energy imbalance on bodyweight. Lancet. 2011;378(9793):826-837.",
      url: "https://doi.org/10.1016/S0140-6736(11)60812-X",
      linkLabel: "doi:10.1016/S0140-6736(11)60812-X",
    },
    {
      claim: "1週間に体重の 0.5〜1% 減らすペースの目安",
      citation:
        "Helms ER, Aragon AA, Fitschen PJ. Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. J Int Soc Sports Nutr. 2014;11:20",
      url: "https://doi.org/10.1186/1550-2783-11-20",
      linkLabel: "doi:10.1186/1550-2783-11-20",
    },
    {
      claim: "1日に食べる量の下限（女性 1,200 kcal・男性 1,500 kcal）",
      citation:
        "Jensen MD, et al. 2013 AHA/ACC/TOS guideline for the management of overweight and obesity in adults. Circulation. 2014;129(25 Suppl 2):S102-S138",
      url: "https://doi.org/10.1161/01.cir.0000437739.71477.ee",
      linkLabel: "doi:10.1161/01.cir.0000437739.71477.ee",
    },
  ],
  decidedByNuTori: [],
};
