import { dailyGuideExample } from "../../daily-guide-example/daily-guide-example";
import { formatExampleValue } from "../../daily-guide-example/format-example-value";
import { WeeksFigure } from "../../daily-guide-example/weeks-figure";
import type { LearnArticle } from "../learn-article";
import { ReviewEquation } from "./estimate/review-equation";
import { ReviewFigure } from "./estimate/review-figure";

export const estimate: LearnArticle = {
  slug: "estimate",
  question: "1日の消費カロリーは計算できる？基礎代謝からの推定と、体重での直し方",
  description:
    "身長・体重・年齢から式で出した消費カロリーは、人によって数百 kcal ずれます。食べた量と体重の変化から自分の消費カロリーを逆算する方法と、nu-tori が1日に食べる量の目安を毎週見直す仕組みを、計算の例と出典つきで説明します。",
  Lead: () => (
    <>
      <p>
        身長・体重・年齢を入れると、1日の消費カロリーを出してくれるサイトがあります。式で出るのは、同じような体格の人の平均に近い値です。筋肉の量やふだんの動きは人によって違うので、本人の消費カロリーとは数百
        kcal ずれることがあります。
      </p>
      <p>
        自分の値に近づけるには、食べた量と体重の変化から逆算します。3週間ほどの記録があれば、自分でも計算できます。
      </p>
      <p>
        nu-tori
        は、体重の変化に合わせて、1日に食べる量の目安を毎週自動で見直すアプリです。このページでは、自分で計算する方法と、nu-tori
        がどう計算しているかを説明します。
      </p>
    </>
  ),
  claims: [
    {
      heading: "消費カロリーは基礎代謝と食事の消化と体を動かす分の合計",
      Research: () => (
        <>
          <p>
            1日に消費するカロリーは、3つに分けられます。横になっているだけでも消費する基礎代謝、食べた物の消化・吸収で消費する分、体を動かして消費する分です。消化・吸収の分は全体の
            5〜15% ほどです。体を動かす分には、運動だけでなく、通勤や家事も入ります。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            nu-tori
            は、3つを分けずに、合計を「推定消費カロリー」として出します。運動の記録を入力する必要はありません。運動で消費した分も、体重の変化に表れるからです。
          </p>
        </>
      ),
    },
    {
      heading: "式で出した消費カロリーは数百kcalずれることがある",
      Research: () => {
        const sedentaryOrLightActivityFactorRange = { lowest: 1.4, highest: 1.69 };
        const activityFactorRangeKcalSpread =
          Math.round(
            ((sedentaryOrLightActivityFactorRange.highest -
              sedentaryOrLightActivityFactorRange.lowest) *
              initial.restingKcal) /
              100,
          ) * 100;
        return (
          <>
            <p>
              ふだんの生活で消費するカロリーは、研究では、特殊な水を飲み、1〜3週間の初めと終わりに尿などを採って測ります。家ではできないので、まず式で見積もります。
            </p>
            <p>
              安静にしているときの消費カロリーを、身長・体重・年齢・性別から出す式はいくつもあります。よく使われる4つを比べたレビューでは、実測との差が
              10% 以内に収まる人がいちばん多かったのは Mifflin-St Jeor の式でした。それでも、10%
              を超えてずれる人はいます。また、もとになった研究には高齢の人や、米国に住む少数派の人種・民族の人のデータが少なく、日本人にどれだけ当たるかは、このレビューからは分かりません。
            </p>
            <p>
              1日の消費カロリーは、安静にしているときの値に、動きの多さの係数を掛けて出します。この係数は、座りがちか軽く動く程度の暮らしでも{" "}
              {sedentaryOrLightActivityFactorRange.lowest.toFixed(2)}〜
              {sedentaryOrLightActivityFactorRange.highest.toFixed(2)} の幅があります。安静時に{" "}
              {kcal(initial.restingKcal)} kcal 消費する人なら、係数の選び方だけで約{" "}
              {kcal(activityFactorRangeKcalSpread)} kcal 変わります。
            </p>
          </>
        );
      },
      NuTori: () => (
        <>
          <p>
            使い始める前の記録が足りないとき、nu-tori は、最初の推定消費カロリーを Mifflin-St Jeor
            の式と、動きの多さの係数で出します。式に使う体重は、目標を始める日の体重の傾向（毎朝の体重をならした値）です。
          </p>
          <ul>
            <li>
              ヘルスケアから歩数を読めるとき: 直前 28
              日のうち歩いた日の平均の歩数で係数を決めます。5,000 歩未満なら 1.4、10,000 歩未満なら
              1.55、それ以上なら 1.7 です
            </li>
            <li>
              歩数を読めないとき: ほぼ座り仕事なら 1.4、立ち仕事が多いなら 1.55、よく動くなら 1.7
              の3つから選びます
            </li>
          </ul>
          <p>
            説明のために作ったAさんの例で計算してみます。{person.ageYears} 歳・身長{" "}
            {person.heightCentimeters} cm・体重 {kg(initial.startingWeightTrendKg, 1)} kg
            の男性で、ほぼ座り仕事です。式で出した安静にしているときの値が{" "}
            {kcal(initial.restingKcal)} kcal でした。nu-tori はこれに {person.activityFactor}{" "}
            を掛けて、最初の推定消費カロリーを {kcal(initial.kcal)} kcal としました。
          </p>
          <p>
            身長・年齢・性別のうち、ヘルスケアから読めない値は、アプリで入力します。身長・年齢・性別・歩数と、使い始める前の摂取エネルギーは、最初の推定にだけ使い、保存しません。
          </p>
        </>
      ),
    },
    {
      heading: "食べた量と体重の変化から消費カロリーを逆算できる",
      Research: () => (
        <>
          <p>
            食べたカロリーが消費カロリーより少ないと、足りない分だけ体重が減ります。体重 1 kg を約
            7,700 kcal とみなすと、食べた量と体重の変化から、消費カロリーを計算できます。
          </p>
          <ol>
            <li>3週間、食べたカロリーと毎朝の体重を記録します</li>
            <li>
              1週目の平均体重から3週目の平均体重を引き、14 日で割って、1日あたりの変化を出します。
              <a href="/learn/weight-trend">体重は水分などで毎日上下する</a>
              ので、1日ずつではなく平均どうしを比べます
            </li>
            <li>1日あたりの変化に 7,700 を掛け、食べたカロリーの1日平均に足します</li>
          </ol>
          <p>
            たとえば、1日平均 {kcal(selfCalculation.averageIntakeKcal)} kcal 食べて、平均体重が{" "}
            {selfCalculation.weightLossKg.toFixed(1)} kg 減ったなら、
            {selfCalculation.weightLossKg.toFixed(1)} × 7,700 ÷ {selfCalculation.days} ＝{" "}
            {kcal(selfCalculation.deficitKcalPerDay)} です。消費カロリーは1日約{" "}
            {kcal(selfCalculation.averageIntakeKcal + selfCalculation.deficitKcalPerDay)} kcal
            と見積もれます。体重が増えたときは、足すかわりに引きます。
          </p>
          <p>
            7,700 kcal は目安です。体脂肪の少ない人では、体重を 1 kg
            減らすのに要るカロリーはこれより少ないと見積もられています。また、体重が減ると消費カロリーも減るので、一度計算して終わりにせず、ときどき計算し直します。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            ほかのアプリなどの記録がヘルスケアにあれば、nu-tori
            は最初から、式ではなく逆算で推定消費カロリーを出します。使うのは直前 28
            日の記録です。食べた量が 14 日分以上あり、体重が 14 日以上の間隔をあけて 4
            日分以上あるときに逆算します。
          </p>
          <p>
            使い始めてからは、毎週月曜に見直します。先週食べた量の平均と推定消費カロリーから、体重の傾向がどれだけ変わるはずだったかを予想し、実際の変化と比べます。実際が予想より重ければ推定を下げ、軽ければ上げます。
          </p>
          <p>
            Aさんの最初の推定消費カロリーは {kcal(initial.kcal)} kcal
            でした。ここでは、Aさんの体が本当に消費するカロリーを{" "}
            {kcal(firstDay.trueExpenditureKcal)} kcal とします。この本当の値は、Aさん本人にも
            nu-tori にも分かりません。1週目（
            {monthDay(exampleReview.weekFirstDay)}〜{dayOfMonth(exampleReview.weekLastDay)}
            日）に、Aさんが食べた量の平均は {kcal(exampleReview.averageEnergyIntakeKcal)} kcal
            でした。nu-tori は推定消費カロリー（{kcal(exampleReview.previousExpenditureKcal)}{" "}
            kcal）との差から、体重の傾向が {kg(exampleReview.predictedWeightChangeKg, 2)} kg
            減ると予想しましたが、実際は減らずに {kg(exampleReview.actualWeightChangeKg, 2)} kg
            増え、予想とのずれは {kg(exampleReview.deviationKg, 2)} kg でした。
          </p>
          <ReviewFigure caption="Aさんの1週目です。点線が nu-tori の予想、実線が実際の体重の傾向です。" />
          <p>nu-tori は、このずれから、推定消費カロリーを次のように直しました。</p>
          <ReviewEquation />
          <p>
            これを毎週くり返すと、Aさんの推定消費カロリーは、本当に消費するカロリー（点線）に近づきました。1日の目安も、それに合わせて毎週計算し直します。
          </p>
          <WeeksFigure
            labels={{
              description:
                "推定消費カロリーが毎週の見直しで本当に消費するカロリーに近づき、1日の目安もそれに沿って下がる",
              estimate: ["推定消費", "カロリー"],
              guide: ["1日の目安"],
              truth: "本当に消費するカロリー",
              emphasized: "estimate",
            }}
            caption="Aさんが使い始めてから5週目までです。実際の利用者ではなく、計算で作った例です。"
          />
        </>
      ),
    },
    {
      heading: "記録の抜けは推定をずらす",
      Research: () => (
        <>
          <p>
            食べた量は、実際より少なく記録しがちです。食事を減らしても体重が減らないと訴える、肥満のある
            10
            人を2週間くわしく調べた研究があります。消費カロリーは体格から予想される値とほぼ同じで、食べた量の記録が実際より平均
            47% 少なくなっていました。
          </p>
          <p>
            逆算では、書き忘れた分だけ消費カロリーも少なく出ます。ただし、毎日 200 kcal
            ずつ書き忘れる人なら、消費カロリーも目安も 200 kcal
            低く出るので、同じ書き忘れ方のまま目安に合わせれば、実際に食べる量はねらいどおりになります。困るのは、週によって抜け方が変わるときです。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            nu-tori
            は、1週間の記録だけで推定を大きく変えないように、予想と実際のずれの一部だけを推定に反映します。使い始めは推定がまだ不確かなので大きく反映し、見直しを重ねるほど小さくします。食事を記録した日が少ない週も、小さくします。食事を毎週7日とも記録したAさんでは、反映した割合は1週目から順に{" "}
            {reviews.map(({ gain }) => `${Math.round(gain * 100)}%`).join("、")} でした。
          </p>
          <p>
            1回の見直しで変える幅にも上限があります。推定消費カロリーは 250 kcal、1日の目安は 150
            kcal までです。Aさんの1週目と2週目は、1日の目安がこの上限に当たりました。
          </p>
          <p>次のどれかに当たる週は見直さず、推定消費カロリーと1日の目安を前の週のままにします。</p>
          <ul>
            <li>使い始めて 7 日に満たない（最初の推定を逆算で出したときは見直します）</li>
            <li>体重の記録が無い（初めての記録が、その週の月曜の1回だけのときも含みます）</li>
            <li>
              食事を記録した日が 4
              日に満たない。1食しか記録していない日のように、食べた量がふだんの半分に満たない日は数えません
            </li>
            <li>
              逆算した消費カロリーが、最初の推定消費カロリーの 0.6
              倍に満たない（食事の記録が抜けているとみなします）
            </li>
            <li>サブスクリプションが切れている</li>
          </ul>
        </>
      ),
    },
  ],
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
      claim: "ふだんの暮らしの消費カロリーを直に測る方法（二重標識水法）",
      citation:
        "Westerterp KR. Doubly labelled water assessment of energy expenditure: principle, practice, and promise. Eur J Appl Physiol. 2017;117(7):1277-1285.",
      url: "https://doi.org/10.1007/s00421-017-3641-x",
      linkLabel: "doi:10.1007/s00421-017-3641-x",
    },
    {
      claim: "ふだんの動きの多さの係数（1.4・1.55・1.7）",
      citation:
        "FAO/WHO/UNU. Human energy requirements. FAO Food and Nutrition Technical Report Series 1. 2004（表 5.3。座りがちか軽い活動は 1.40〜1.69、活動的は 1.70〜1.99）。nu-tori は、この幅の中から値を選びました。",
      url: "https://www.fao.org/4/y5686e/y5686e07.htm",
      linkLabel: "FAO の第5章",
    },
    {
      claim: "歩数で動きの多さを分ける境（5,000 歩・10,000 歩）",
      citation:
        "Tudor-Locke C, Bassett DR Jr. How many steps/day are enough? Preliminary pedometer indices for public health. Sports Med. 2004;34(1):1-8。歩数から係数への当てはめは nu-tori が決めました。",
      url: "https://doi.org/10.2165/00007256-200434010-00001",
      linkLabel: "doi:10.2165/00007256-200434010-00001",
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
  decidedByNuTori: [
    "毎週の見直しで、1日の目安を前の週から変える幅の上限（150 kcal）",
    "毎週の見直しで、推定消費カロリーに反映する割合（最初の推定値の誤差の幅・1週に消費カロリーが変わる大きさ・その週の記録から計算した値のばらつき）",
    "毎週の見直しで、推定消費カロリーを1回に変更する幅の上限（250 kcal）",
    "逆算した消費カロリーが少なすぎるときに、記録漏れとみなして見直しを見送る下限（最初の推定消費カロリーの 0.6 倍）",
    "逆算と見直しに要る記録の日数（14 日・4 日など）",
  ],
};

const { kcal, kg, monthDay, dayOfMonth } = formatExampleValue;
const { person, initial, reviews, exampleReview, firstDay } = dailyGuideExample;

const selfCalculation = {
  averageIntakeKcal: 2000,
  weightLossKg: 0.6,
  days: 14,
  deficitKcalPerDay: Math.round((0.6 * 7700) / 14),
};
