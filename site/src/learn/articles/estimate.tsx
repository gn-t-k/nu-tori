import type { LearnArticle } from "../learn-article";
import { BalanceFigure } from "./estimate/balance-figure";
import { FormulaCalculator } from "./estimate/formula-calculator";
import { RecordCalculator } from "./estimate/record-calculator";
import { WeeklyAverageFigure } from "./estimate/weekly-average-figure";

export const estimate: LearnArticle = {
  slug: "estimate",
  question: "消費カロリーの出し方｜計算と3週間の記録",
  description:
    "身長や体重から1日の消費カロリー（メンテナンスカロリー）と痩せるために食べる量をすぐ計算できます。3週間の食事と体重の記録から、自分の消費カロリーを出し直して次に食べる量を決める手順もまとめました。",
  Lead: () => (
    <>
      <p>
        {
          "食べる量が1日の消費カロリーと同じなら体重は変わらず、この量をメンテナンスカロリーとも呼びます。それより少なく食べると痩せます。下の計算は 10% を超えてずれる人もいるため、まず目安で3週間記録して出し直します。"
        }
      </p>
      <script src="/learn-calculator.js" defer />
    </>
  ),
  claims: [
    {
      heading: "1. 今日から食べる量を決める",
      Research: () => (
        <>
          <p>{"生活に近い行を見ます。迷っても3週間後に直せます。"}</p>
          <FormulaCalculator />
          <p>
            {
              "1,970 なら 2,000 kcal に丸めて構いません。女性は 1,200、男性は 1,500 kcal より少なくしないでください。"
            }
          </p>
          <details class="learn-details">
            <summary>{"計算の式と目安"}</summary>
            <p>
              {"まず、じっとしていても使うカロリー（基礎代謝）を Mifflin-St Jeor の式で出します。"}
            </p>
            <ul class="learn-formula">
              <li>{"男性：10 × 体重(kg) + 6.25 × 身長(cm) − 5 × 年齢 + 5"}</li>
              <li>{"女性：10 × 体重(kg) + 6.25 × 身長(cm) − 5 × 年齢 − 161"}</li>
            </ul>
            <p>{"次に、ふだんの動きに合わせて下の数を掛け、1日の消費カロリーの目安を出します。"}</p>
            <ul>
              <li>{"1.40：ほとんど座って過ごす人"}</li>
              <li>{"1.55：座る仕事が中心で、通勤や家事などで立ったり歩いたりもする人"}</li>
              <li>
                {
                  "1.70：建設の仕事のように体を使う人や、座る仕事でも毎日1時間ほど走る・自転車をこぐなどの運動をする人"
                }
              </li>
            </ul>
            <p>
              {
                "痩せる速さは、1週間に体重の 0.5〜1% が目安です。このページでは 0.5% で計算しており、体重 78 kg の人なら1日約 430 kcal 減らす量にあたります。ただし、女性は 1,200 kcal、男性は 1,500 kcal より少なくならないようにしています。"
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
          <p>{"決めた量を目安に食べながら記録します。"}</p>
          <p>
            {
              "市販品は栄養成分表示の「エネルギー」が1袋分か 100 g 分か確かめます。自炊や外食は食事記録アプリで近い料理を選び、飲み物やお菓子も入れます。"
            }
          </p>
          <p>
            {
              "調味料を入れないなど、数え落としがあっても大丈夫です。途中で数え方を変えるとずれるので、3週間もその後も同じやり方で続けます。"
            }
          </p>
          <p>
            {
              "記録できない日は飛ばし、できた日の平均を使えますが、抜けが多いほど当てになりません。飲み会などで食べすぎた日だけ飛ばすとずれるので、だいたいの量でも入れます。"
            }
          </p>
          <p>
            {
              "体重は起きてトイレのあと、食べる前に毎朝量ります。1週目と3週目の平均を使うので、2週目は量れなくても計算できます。食事は2週目も記録します。"
            }
          </p>
          <WeeklyAverageFigure />
        </>
      ),
    },
    {
      heading: "3. 3週間後、消費カロリーを出す",
      Research: () => (
        <>
          <p>{"食事の1日平均は合計÷記録日数です。体重が減らなくても増えても計算できます。"}</p>
          <RecordCalculator />
          <p>{"体重が減ると消費カロリーも減るため、ときどき計算し直します。"}</p>
          <details class="learn-details">
            <summary>{"記録からの計算"}</summary>
            <p>
              {
                "食べたカロリーが消費カロリーより少ないと、足りない分は体脂肪など体にためたものから使われます。このページでは、体重 1 kg の変化を約 7,700 kcal として計算します。ただし、体脂肪が少ない人ではこれより少ないこともあります。"
              }
            </p>
            <ul class="learn-formula">
              <li>{"減った体重 = 1週目の平均体重 − 3週目の平均体重"}</li>
              <li>{"1日の消費カロリー = 3週間の食事の1日平均 + 減った体重 × 7,700 ÷ 14"}</li>
            </ul>
            <p>
              {
                "14 で割るのは、1週目の真ん中（4日目）から3週目の真ん中（18日目）までが 14 日間だからです。体重が増えていたときは、増えた分を使って足す代わりに引きます。ここで出る値も見積もりで、正確な実測ではありません。"
              }
            </p>
            <p>
              {
                "たとえば、30歳・172 cm・78 kg で座り仕事のAさんの場合です。最初の計算では消費カロリーの目安が 2,390 kcal、痩せるために食べる量が 1,970 kcal と出たため、2,000 kcal に丸めて目標にしました。"
              }
            </p>
            <p>
              {
                "3週間、1日平均 2,000 kcal 食べたところ、平均体重は 78.0 kg から 77.4 kg へ 0.6 kg 減りました。"
              }
            </p>
            <ul class="learn-formula">
              <li>{"0.6 × 7,700 = 4,620"}</li>
              <li>{"4,620 ÷ 14 = 330"}</li>
              <li>{"2,000 + 330 = 2,330"}</li>
            </ul>
            <BalanceFigure />
            <p>{"消費カロリーは約 2,330 kcal、次に食べる量の目安は約 1,900 kcal と出ます。"}</p>
            <p>
              {
                "なお、毎日同じように数え落としがあると、計算で出る消費カロリーも同じだけ少なく出ます。そのあとも同じ数え方で次の目標に合わせれば、実際に食べる量はねらいどおりになります。"
              }
            </p>
          </details>
        </>
      ),
    },
  ],
  introduction: {
    heading: "アプリに任せるなら",
    Content: () => (
      <p>
        {
          "記録や見直しが大変なら、iPhoneアプリ「nu-tori」もあります。食事の写真か文章を送るとカロリーを推定し、体重の変化に合わせて食べる目安を毎週自動で見直します。"
        }
      </p>
    ),
  },
  closing: {
    sourcesSummary: "参考資料（9件）",
    sourcesPreface: "このページの計算や数値の目安は、次の資料をもとにしています。",
    disclaimer:
      "このページは医師の診断や治療の代わりになりません。持病がある方は医師に相談してください。",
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
      claim: "ふだんの動きに合わせて掛ける数",
      citation:
        "FAO/WHO/UNU. Human energy requirements. FAO Food and Nutrition Technical Report Series 1. 2004",
      url: "https://www.fao.org/4/y5686e/y5686e07.htm",
      linkLabel: "FAO の第5章",
    },
    {
      claim: "食べたカロリーと消費カロリーの差による体重の変化",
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
      claim: "体脂肪が少ない人では体重 1 kg あたりのカロリーが少なくなること",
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
      claim: "1週間に体重の 0.5〜1% 減らす速さの目安",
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
