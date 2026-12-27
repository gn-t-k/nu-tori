import type { LearnArticle } from "../learn-article";

export const estimate: LearnArticle = {
  slug: "estimate",
  question: "1日の消費カロリーは計算できる？基礎代謝からの推定と、体重での直し方",
  description:
    "1日の消費カロリーは、計算式だけで正確に出すことはできません。式で最初の目安を出す方法と、食べたカロリーと体重の変化から計算し直す方法を、計算の例と出典つきで説明します。",
  Lead: () => (
    <p>
      1日の消費カロリーは、計算式だけで正確に出すことはできません。式で分かるのは最初の目安までです。食べたカロリーと体重の変化から計算し直すと、式より自分の体に近い値を見積もれます。
    </p>
  ),
  claims: [
    {
      heading: "最初の目安は安静時の式と動きの係数で出す",
      Research: () => (
        <>
          <p>
            1日の消費カロリーは、基礎代謝、食べた物の消化・吸収で消費する分、体を動かして消費する分の3つに分かれます。体を動かす分には、運動のほかに通勤や家事も入ります。消化・吸収で消費する分は全体の
            5〜15% です。
          </p>
          <p>
            最初の目安を出すには、まず安静時の消費カロリーを Mifflin-St Jeor
            の式で計算します。動きの多さの係数は本来、基礎代謝に掛けますが、ここでは式で出した安静時の値を代わりに使います。
          </p>
          <ul>
            <li>男性: 10 × 体重 kg ＋ 6.25 × 身長 cm − 5 × 年齢 ＋ 5</li>
            <li>女性: 10 × 体重 kg ＋ 6.25 × 身長 cm − 5 × 年齢 − 161</li>
          </ul>
          <p>
            次に、出た安静時の値に動きの多さの係数を掛けて、1日の目安を出します。係数は、座りがちか軽く動く程度の暮らしで
            1.40〜1.69、活動的な暮らしで 1.70〜1.99 です。
          </p>
        </>
      ),
    },
    {
      heading: "式の目安には 10% を超えるずれや約 500 kcal の差が出ることがある",
      Research: () => (
        <>
          <p>安静時の式にも、動きの係数にも、ずれが出ます。</p>
          <p>
            よく使われる4つの式を比べたレビューでは、実測との差が 10%
            以内に収まる人がいちばん多かったのは Mifflin-St Jeor の式でした。それでも、10%
            を超えてずれる人はいます。高齢の人や、米国に住む少数派の人種・民族の人のデータは少なく、日本人にどれだけ当たるかはこのレビューからは分かりません。
          </p>
          <p>
            動きの係数の選び方でも、答えは大きく変わります。たとえば、30歳・172 cm・78 kg
            の男性は、安静時の値が 1,710 kcal です。座りがちか軽く動く程度の暮らしとして 1.40
            を掛けると約 2,390 kcal、1.69 を掛けると約 2,890 kcal になります。係数の選び方だけで約
            500 kcal 変わります。
          </p>
        </>
      ),
    },
    {
      heading: "自分の消費カロリーは3週間の記録から計算できる",
      Research: () => (
        <>
          <p>
            食べたカロリーが消費カロリーより多いと体重は増え、少ないと減ります。体重 1 kg は約 7,700
            kcal とみなされます。この関係から、自分の記録を使って消費カロリーを計算できます。
          </p>
          <p>
            <a href="/learn/weight-trend">体重は水分などで毎日上下します</a>
            。1日ごとの数値ではなく、1週間ごとの平均どうしを比べます。手順は次の4つです。
          </p>
          <ol>
            <li>3週間、食べたカロリーと毎朝の体重を記録します。</li>
            <li>1週目の平均体重から、3週目の平均体重を引きます。</li>
            <li>出た差に 7,700 を掛け、14 で割ります。</li>
            <li>その値を、食べたカロリーの1日平均に足します。</li>
          </ol>
          <p>
            1週目の平均と3週目の平均は2週間（14日）離れているため、14
            で割って1日あたりの差に直します。
          </p>
          <p>
            たとえば、食べたカロリーが1日平均 2,000 kcal で、平均体重が 0.6 kg 減ったとします。0.6 ×
            7,700 ÷ 14 ＝ 330 なので、消費カロリーは 2,000 ＋ 330 で約 2,330 kcal です。体重が 0.6
            kg 増えたときは、2,000 から 330 を引いて約 1,670 kcal になります。
          </p>
          <p>
            体重 1 kg が約 7,700 kcal というのは目安です。体脂肪の少ない人では、1 kg
            減らすのに要るカロリーはこれより少ないと見積もられています。
          </p>
        </>
      ),
    },
    {
      heading: "記録に書き忘れがあっても付け方が同じなら使える",
      Research: () => (
        <>
          <p>
            食べた量の記録に書き忘れがあると、計算で出る消費カロリーも、その分だけ少なくなります。たとえば、毎日
            200 kcal を書き忘れる人は、計算した消費カロリーも 200 kcal
            低く出ます。その値から食べる量を決め、同じ書き忘れ方のまま記録を合わせれば、実際に食べる量はねらいどおりになります。週によって書き忘れの量が変わると、計算がぶれます。
          </p>
          <p>
            記録が実際より少なくなる例として、食事を減らしても体重が減らないと訴える、肥満のある10人を2週間調べた研究があります。消費カロリーは体格から予想される値とほぼ同じ（差は
            5% 以内）でしたが、食べた量の記録は実際より平均 47%
            少なくなっていました。10人の結果なので、誰にでも当てはまるわけではありません。
          </p>
        </>
      ),
    },
    {
      heading: "体重が減ると消費カロリーも減る",
      Research: () => (
        <>
          <p>
            消費カロリーは、一度計算して終わりにはできません。体重が減ると、消費カロリーも減るためです。体重が落ちてきたら、食べたカロリーと体重の記録からときどき計算し直します。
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
        は、体重の変化に合わせて、1日に食べる量の目安を毎週自動で見直すアプリです。食事の写真か文章を送ると、カロリーを推定します。食べた量と体重から消費カロリーを計算し直す作業を、毎週代わりに行います。
      </p>
    ),
  },
  sources: [
    {
      claim: "体が消費するカロリーの内訳と、消化・吸収で消費する分の割合",
      citation:
        "Westerterp KR. Diet induced thermogenesis. Nutr Metab (Lond). 2004;1(1):5（消化・吸収で消費する分は1日の消費の 5〜15%）。",
      url: "https://doi.org/10.1186/1743-7075-1-5",
      linkLabel: "doi:10.1186/1743-7075-1-5",
    },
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
      claim: "食べた量の記録が実際より少なくなりがちなこと",
      citation:
        "Lichtman SW, Pisarska K, Berman ER, et al. Discrepancy between self-reported and actual caloric intake and exercise in obese subjects. N Engl J Med. 1992;327(27):1893-1898.",
      url: "https://doi.org/10.1056/NEJM199212313272701",
      linkLabel: "doi:10.1056/NEJM199212313272701",
    },
  ],
  decidedByNuTori: [],
};
