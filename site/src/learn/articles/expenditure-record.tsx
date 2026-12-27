import type { LearnArticle } from "../learn-article";
import { BalanceFigure } from "./expenditure-record/balance-figure";
import { RecordCalculator } from "./expenditure-record/record-calculator";
import { WeeklyAverageFigure } from "./expenditure-record/weekly-average-figure";

export const expenditureRecord: LearnArticle = {
  slug: "expenditure-record",
  question: "3週間の記録で消費カロリー（メンテナンスカロリー）を出し直す",
  description:
    "計算式で出る消費カロリーは実際とずれることもあります。3週間、食事と毎朝の体重を記録すると、自分の消費カロリー（メンテナンスカロリー）と次に食べる目安を出し直せます。記録のコツと計算欄もまとめています。",
  Lead: () => (
    <>
      <p>
        {
          "計算式の消費カロリーは目安で、実際と 10% を超えてずれる人もいます。体重が変わらない食べる量（メンテナンスカロリー）は、3週間の食事と体重から出し直せます。"
        }
      </p>
      <script src="/learn-calculator.js" defer />
    </>
  ),
  claims: [
    {
      heading: "3週間、食事を記録する",
      Research: () => (
        <>
          <p>{"計算で出した目安があればそのとおりに、なければふだんどおりに食べます。"}</p>
          <p>
            <a href="/learn/estimate">{"今日の目安を計算する"}</a>
          </p>
          <p>
            {
              "市販品は栄養成分表示の「エネルギー（kcal）」がカロリーです。1袋分か 100 g 分かを確かめます。自炊や外食は食事記録アプリで近い料理を探し、飲み物やお菓子も入れます。"
            }
          </p>
          <p>
            {
              "調味料を省くなど、だいたいの数え方で構いません。ずっと同じ数え方なら消費カロリーも同じだけ低めに出て、その後もつじつまが合います。途中で変えると合わなくなります。"
            }
          </p>
          <p>
            {
              "忘れた日は飛ばして大丈夫ですが、食べすぎた日だけ抜くと平均が低くなるので、ざっくりした量でも入れましょう。"
            }
          </p>
        </>
      ),
    },
    {
      heading: "体重は毎朝量る",
      Research: () => (
        <>
          <p>
            {
              "起きてトイレのあと、食べる前に量ります。水分などで毎日上下するので、1週目と3週目の平均を比べます。"
            }
          </p>
          <WeeklyAverageFigure />
        </>
      ),
    },
    {
      heading: "3週間後に消費カロリーを出す",
      Research: () => (
        <>
          <p>
            {"食事と体重の平均を下に入れます。合計を記録日数で割るか、平均が出るアプリを使います。"}
          </p>
          <RecordCalculator />
          <details class="learn-details">
            <summary>{"計算のしかたを見る"}</summary>
            <p>
              {
                "1日の消費カロリーと同じだけ食べると体重は変わらず、それより少なく食べると、足りない分が体脂肪などから使われて体重が減ります。だから、食べた量と体重の変化から、1日に使ったカロリーを逆算できます。"
              }
            </p>
            <p>
              {
                "たとえば、30歳・172 cm・78 kg・座り仕事の男性が、3週間で1日平均 2,000 kcal 食べ、平均体重が1週目の 78.0 kg から3週目の 77.4 kg へ 0.6 kg 減った場合で見てみます。"
              }
            </p>
            <p>
              {
                "体重 1 kg は約 7,700 kcal として計算します。体脂肪の少ない人では、これより少ないこともあります。1週目の真ん中（4日目）から3週目の真ん中（18日目）までが 14 日なので、減った分のカロリーを 14 で割って1日あたりを出します。"
              }
            </p>
            <ul class="learn-formula">
              <li>{"0.6 × 7,700 = 4,620"}</li>
              <li>{"4,620 ÷ 14 = 330"}</li>
              <li>{"2,000 + 330 = 2,330"}</li>
            </ul>
            <BalanceFigure />
            <p>
              {
                "この例では、1日の消費カロリーは約 2,330 kcal、次に食べる量は約 1,900 kcal になります。体重が減らなかったり増えたりしても、上の欄にそのまま入れれば同じように計算できます（増えたときは、足す代わりに引いて計算します）。こうして出る値も体重の変化から出した見積もりなので、あくまで目安として使ってください。"
              }
            </p>
          </details>
          <p>
            {
              "次に食べる量は、週に体重の 0.5% 減らすペースです。女性 1,200・男性 1,500 kcal より少なくはしません。妊娠中・授乳中や痩せ気味の方は、この計算で痩せようとしないでください。"
            }
          </p>
          <p>
            {
              "体重が減ると消費カロリーも減ります。同じ量で週の平均体重が減らなくなったら、また3週間分で出し直します。"
            }
          </p>
        </>
      ),
    },
  ],
  introduction: {
    heading: "記録を楽にしたいときは",
    Content: () => (
      <>
        <p>
          {
            "iPhone アプリ「nu-tori」は、食事の写真か文章を送るとカロリーを推定し、体重の変化に合わせて食べる目安を毎週自動で見直します。"
          }
        </p>
      </>
    ),
  },
  closing: {
    sourcesSummary: "参考にした資料（8件）",
    sourcesPreface: "このページの数字や考え方の根拠にした資料です。",
    disclaimer:
      "このページは医師の診断や治療の代わりになりません。持病がある方は医師に相談してください。",
  },
  sources: [
    {
      claim: "計算式で出した消費カロリーと実際のずれ",
      citation:
        "Frankenfield D, Roth-Yousey L, Compher C. Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review. J Am Diet Assoc. 2005;105(5):775-789.",
      url: "https://doi.org/10.1016/j.jada.2005.02.005",
      linkLabel: "doi:10.1016/j.jada.2005.02.005",
    },
    {
      claim: "食べた量と消費カロリー、体重の変化の関係",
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
      claim: "体脂肪の少ない人では 1 kg あたりのカロリーが少なくなること",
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
      claim: "痩せるために体重を減らす速さの目安（1週間に体重の 0.5〜1%）",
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
    {
      claim: "妊娠中や授乳中の人は痩せるための食事制限に向かないこと",
      citation:
        "NHLBI. The Practical Guide: Identification, Evaluation, and Treatment of Overweight and Obesity in Adults. NIH Publication No. 00-4084. 2000",
      url: "https://www.nhlbi.nih.gov/files/docs/guidelines/prctgd_c.pdf",
      linkLabel: "NHLBI の手引き（PDF）",
    },
  ],
  decidedByNuTori: [],
};
