import { dailyGuideExample } from "../../daily-guide-example/daily-guide-example";
import { formatExampleValue } from "../../daily-guide-example/format-example-value";
import { WeeksFigure } from "../../daily-guide-example/weeks-figure";
import type { LearnArticle } from "../learn-article";
import { ReviewEquation } from "./estimate/review-equation";
import { ReviewFigure } from "./estimate/review-figure";

// 「nu-tori では」の決まりの文は、書いたときのサーバーのドメイン層のコードに合わせた（server/src/expenditure-estimate/domain/compute-initial-expenditure-estimate/、server/src/expenditure-estimate/domain/exclude-partially-recorded-days/、server/src/weekly-review/domain/compute-reviewed-expenditure/compute-reviewed-expenditure.ts、server/src/weekly-review/domain/judge-review-week/judge-review-week.ts、server/src/daily-guide/domain/maximum-weekly-change-kcal.ts）。サーバーで値や決まりを変えたら、同じ PR でここを直す
export const estimate: LearnArticle = {
  slug: "estimate",
  question: "1日の消費カロリーは計算できる？基礎代謝からの推定と、体重での直し方",
  description:
    "身長・体重・年齢から式で出した消費カロリーは、人によって数百 kcal ずれます。食べた量と体重の変化から自分の消費カロリーに近づけていく方法と、nu-tori が毎週の見直しで推定を調整する仕組みを、研究をもとに説明します。",
  Lead: () => (
    <>
      <p>
        ダイエットを始めるとき、多くの人はまず自分の消費カロリーを調べます。ところが、計算するサイトやアプリによって、出てくる値が数百
        kcal 違うことがあります。
      </p>
      <p>
        身長・体重・年齢から式で出せるのは、同じような体格の人の平均に近い、おおよその値です。筋肉の量やふだんの動きは人によって違うので、あなたの本当の消費カロリーとは数百
        kcal
        ずれることがあります。自分の値に近づけるには、実際に食べた量と体重の変化から逆算します。
      </p>
      <p>
        nu-tori
        では、最初は式で消費カロリーを推定し、毎週あなたが食べた量と体重の変化を見て推定を調整します。使い続けるほど、推定はあなたの体に合っていきます。
      </p>
    </>
  ),
  claims: [
    {
      heading: "消費カロリーは基礎代謝と食事の消化と体を動かす分の合計",
      Research: () => (
        <>
          <p>
            体が1日に消費するカロリーは、大きく3つに分けられます。何もせず横になっていても消費する基礎代謝、食べた物の消化・吸収で消費する分、体を動かして消費する分です。ふつうの暮らしでは基礎代謝がいちばん大きく、消化・吸収で消費する分は全体の
            5〜15% ほどです。体を動かす分は、運動だけでなく、通勤や家事などふだんの動きも含みます。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            nu-tori
            は、3つを分けずに、合計を「推定消費カロリー」として推定します。運動の記録は使いません。運動で消費した分も、体重の動きに表れるからです。
          </p>
        </>
      ),
    },
    {
      heading: "式で出した消費カロリーは数百kcalずれることがある",
      Research: () => {
        // FAO/WHO/UNU 2004 の表 5.3 の「座りがちか軽い活動」の係数の幅。Aさんの係数（person.activityFactor）とは別の値
        const sedentaryOrLightActivityFactorRange = { lowest: 1.4, highest: 1.69 };
        // 係数の幅による推定消費カロリーの開き。「約」で示す概算なので 100 kcal 単位に丸める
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
              ふだんの生活で消費するカロリーを直接測るには、特殊な水を飲んで1〜3週間尿を調べるような研究用の大がかりな検査が必要で、自分で手軽に測る方法はありません。そのため、まずは計算式で推定し、別の手がかりで確かめていくことになります。
            </p>
            <p>
              安静時の消費カロリーを身長・体重・年齢・性別から出す式はいくつもあり、比較研究でもっとも精度が高いとされるのは
              Mifflin-St Jeor の式です。それでも、人によっては実測値と10%以上ずれます。
            </p>
            <p>
              1日の消費カロリーは、この安静時の値に、ふだんの活動量に合わせた係数を掛けて計算します。この係数も、デスクワーク中心など運動習慣のない生活の中だけで{" "}
              {sedentaryOrLightActivityFactorRange.lowest.toFixed(2)}〜
              {sedentaryOrLightActivityFactorRange.highest.toFixed(2)} と幅があります。安静時に{" "}
              {kcal(initial.restingKcal)} kcal 消費する人なら、係数の選び方だけで約{" "}
              {kcal(activityFactorRangeKcalSpread)} kcal 変わります。
            </p>
          </>
        );
      },
      NuTori: () => (
        <>
          <p>
            nu-tori は、最初の推定消費カロリーを、Mifflin-St Jeor
            の式で出した値に、ふだんの動きの多さの係数を掛けて出します。式に使う体重は、目標を始める日の体重の傾向です。
          </p>
          <ul>
            <li>
              ヘルスケアから歩数を読めるとき: 直前 28
              日のうち歩いた日の平均の歩数で係数を決めます。5,000 歩未満なら 1.4、10,000 歩未満なら
              1.55、それ以上なら 1.7 です
            </li>
            <li>
              歩数を読めないとき: ほぼ座り仕事なら 1.4、立ち仕事が多いなら 1.55、よく動くなら 1.7
              の3つから選んでいただきます
            </li>
          </ul>
          <p>
            たとえば、{person.ageYears} 歳・身長 {person.heightCentimeters} cm・体重{" "}
            {kg(initial.startingWeightTrendKg, 1)} kg
            の男性で、ほぼ座り仕事のAさんは、式で出した安静にしているときの値が{" "}
            {kcal(initial.restingKcal)} kcal でした。nu-tori はこれに {person.activityFactor}{" "}
            を掛けて、最初の推定消費カロリーを {kcal(initial.kcal)} kcal としました。
          </p>
          <p>
            身長・年齢・性別のうち、ヘルスケアから読めない値は、アプリで入力していただきます。ヘルスケアから読み取った身体データや使い始める前の摂取エネルギーは、最初の推定にだけ使い、保存しません。
          </p>
        </>
      ),
    },
    {
      heading: "食べた量と体重の変化から消費カロリーを逆算できる",
      Research: () => (
        <>
          <p>
            体重は、食べたカロリーが消費カロリーより多いと増え、少ないと減ります。体重 1 kg は約
            7,700 kcal
            にあたるとみなせるので、食べた量と体重の変化が分かれば、消費カロリーを逆算できます。たとえば、毎日
            2,000 kcal 食べて体重が1日に 0.1 kg ずつ減っていたなら、消費カロリーは 2,000 kcal に 770
            kcal を足した約 2,770 kcal です。
          </p>
          <p>
            ただし、体重が減ると消費カロリーも減るので、長く続けるとこの計算はずれていきます。一度だけ計算するのではなく、記録が増えるたびに計算し直す必要があります。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            使い始める前の記録が足りるとき、nu-tori
            は最初の推定消費カロリーを式ではなく逆算で出します。今日を除く直前 28
            日間の1日あたりの平均摂取カロリーと、その期間の体重の変化量から逆算します。体重の変化量は、毎日の体重の推移（近似直線の傾き）から求めます。摂取カロリーには、使い始めた日からは
            nu-tori
            の食事の記録を、その前はヘルスケアの摂取エネルギーを使います。食事の記録（ヘルスケアの摂取エネルギーを含む）が
            14 日分以上あり、かつ体重の記録が 14 日間以上にわたって 4 日分以上あることが条件です。
          </p>
          <p>
            使い始めてからは、毎週月曜に、先週食べた量の平均と推定消費カロリーから体重の傾向がどれだけ変わるはずだったかを予想し、実際の体重の傾向の変化と比べます。実際の体重が予想より重いほうにずれたら推定を下げ、軽いほうにずれたら推定を上げます。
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
          <p>nu-tori は、このずれから、推定消費カロリーを次のように調整しました。</p>
          <ReviewEquation />
          <p>
            これを毎週くり返すと、Aさんの推定消費カロリーは、本当に消費するカロリー（点線）に近づいていきます。1日の摂取カロリーの目安も、それに合わせて計算し直されます。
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
            caption="Aさんが使い始めてから5週目までです。推定消費カロリーが毎週調整され、1日の目安もそれに合わせて下がります。"
          />
        </>
      ),
    },
    {
      heading: "記録の抜けは推定をずらす",
      Research: () => (
        <>
          <p>
            食べた量の記録は、実際より少なくなりがちです。「少なく食べているのに体重が減らない」と訴えた人たちの食事と消費カロリーを2週間くわしく測った研究では、消費カロリーは体格から予想されるとおりでしたが、記録した食べた量は実際より平均で約半分（47%）少なくなっていました。
          </p>
          <p>
            逆算に使う摂取カロリーが少なく記録されていると、消費カロリーも少なく見積もってしまいます。1週の記録だけで推定を大きく変えると、記録の抜けがそのまま推定のずれになります。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            nu-tori
            は、毎週の見直しで、ずれの分を一度に全部は推定に反映しません。反映する割合は、「今の推定値の不確かさ（誤差の幅）」と「その週の記録から計算した値のばらつき」のバランスで決めます（カルマンフィルタという計算方法です）。
          </p>
          <ul>
            <li>
              最初の推定値の誤差の幅は、式で出したときは 400 kcal、逆算したときは 200 kcal
              と見積もります。体重の変化などで実際の消費カロリーも週に 40 kcal
              ほど変わりうるため、毎週その分の不確かさを少し足しつつ、見直しを重ねるごとに誤差の幅を縮めていきます
            </li>
            <li>
              その週の記録から見える値のばらつきは、食事を7日とも記録した週で 200 kcal
              とし、記録した日が少ない週ほど大きく見積もります
            </li>
          </ul>
          <p>
            今の推定値がまだ不確かなうちほど、またその週の記録がそろっているほど、ずれを大きく反映します。Aさんは最初の推定を式で出し、食事を毎週7日とも記録したので、反映する割合は1週目から順に{" "}
            {reviews.map(({ gain }) => `${Math.round(gain * 100)}%`).join("、")}{" "}
            と小さくなりました。
          </p>
          <p>
            さらに、1回の見直しで推定消費カロリーを変えるのは 250 kcal
            までにし、1日の目安は前の週から 150 kcal
            より大きく上げ下げしません。Aさんの1週目と2週目は、推定消費カロリーからそのまま計算すると1日の目安が
            150 kcal 以上下がるところでしたが、どちらも 150 kcal
            までの変更にとどめました。4週目の1日の目安は {kcal(lastReview.guideKcal)} kcal です。
          </p>
          <p>
            次のどれかに当たる週は、見直しを見送り、推定消費カロリーと1日の目安を前の週のままにします。
          </p>
          <ul>
            <li>使い始めて 7 日に満たない（逆算で始めた場合は除きます）</li>
            <li>
              その週に、体重の記録が無い（初めての体重の記録が、その週の月曜の1回だけのときも含みます）
            </li>
            <li>
              その週に、食事を記録した日が 4 日に満たない（1食だけ記録した日などは数えません）
            </li>
            <li>
              食べた量と体重の傾向の変化から出した消費カロリーが、最初の推定消費カロリーの 0.6
              倍に満たない（基礎代謝を大きく下回る値になるため、食事の記録漏れとみなします）
            </li>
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
        "体重 1 kg を約 7,700 kcal とみなす目安が、減量を長く続けると消費カロリーの変化によってずれること",
      citation:
        "Hall KD. What is the required energy deficit per unit weight loss? Int J Obes. 2008;32(3):573-576.",
      url: "https://doi.org/10.1038/sj.ijo.0803720",
      linkLabel: "doi:10.1038/sj.ijo.0803720",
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
const { person, initial, reviews, exampleReview, lastReview, firstDay } = dailyGuideExample;
