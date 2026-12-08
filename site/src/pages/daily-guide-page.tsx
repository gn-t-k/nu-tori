import type { SitePage } from "../site-page";
import { dailyGuideExample } from "../daily-guide-example/daily-guide-example";
import { formatExampleValue } from "../daily-guide-example/format-example-value";
// 図は考え方のページのそばから読む。出し方のページは、考え方のページへ転送するときに消す（#1117）
import { PlateauFigure } from "../learn/articles/adaptation/plateau-figure";
import { ReviewEquation } from "../learn/articles/estimate/review-equation";
import { ReviewFigure } from "../learn/articles/estimate/review-figure";
import { TrendFigure } from "../learn/articles/weight-trend/trend-figure";
import { WeeksFigure } from "../daily-guide-example/weeks-figure";

// 目標の設定と目標の画面のリンク（#641）が開く先。最初の読み手は、栄養の知識が無く数秒しか読まない人（docs/ui-design/0001-first-release/00-persona-model.md の Tさん）なので、答えを先に置く
// 決まりの文は、書いたときのサーバーのドメイン層のコードに合わせた（場所は節ごとのコメント）。サーバーで値や決まりを変えたら、同じ PR でここを直す
export const dailyGuidePage: SitePage = {
  outputPath: "/daily-guide",
  title: "1日の目安が、あなたの体に合っていく仕組み | nu-tori",
  description:
    "nu-tori が、推定消費カロリーと1日の目安をどう出し、毎週の記録でどうあなたの体に合わせていくかを説明します。",
  kind: "public",
  // 目標の設定と目標の画面のリンク（#641）と同じ文言にする
  footerLabel: "1日の目安が、あなたの体に合っていく仕組み",
  Content: () => <DailyGuideContent />,
};

const { kcal, kg, monthDay, dayOfMonth } = formatExampleValue;
const toRoundedPercent = (ratio: number) => Math.round(ratio * 100);
// FAO/WHO/UNU 2004 の表 5.3 の「座りがちか軽い活動」の係数の幅。Aさんの係数（person.activityFactor）とは別の値
const sedentaryOrLightActivityFactorRange = { lowest: 1.4, highest: 1.69 };
const {
  person,
  initial,
  reviews,
  exampleReview,
  lastReview,
  firstDay,
  lastDay,
  plateauStart,
  plateauAfterOneYear,
  plateauAfterTwoYears,
} = dailyGuideExample;
// 係数の幅による、Aさんの推定消費カロリーの開き。「約」で示す概算なので 100 kcal 単位に丸める
const activityFactorRangeKcalSpread =
  Math.round(
    ((sedentaryOrLightActivityFactorRange.highest - sedentaryOrLightActivityFactorRange.lowest) *
      initial.restingKcal) /
      100,
  ) * 100;

const DailyGuideContent = () => (
  <>
    <h1>1日の目安が、あなたの体に合っていく仕組み</h1>
    <p>
      nu-tori
      は、あなたの体が1日に使うカロリーを推定します。この値を「推定消費カロリー」と呼びます。やせたいときは推定消費カロリーより少ない量を、体重を増やしたいときは多い量を、nu-tori
      は1日の目安にします。
    </p>
    <p>
      ただ、最初の推定は、あなたの身長・体重・年齢から出した、おおよその値です。筋肉の量やふだんの動きは人によって違うので、最初の推定は、あなたの体と数百
      kcal ずれることがあります。
    </p>
    <div class="answer">
      <p>
        <strong>
          ずれていても、nu-tori
          が毎週あなたの体重の記録を見て、目安を直します。使い続けるほど、目安はあなたの体に合っていきます。
        </strong>
      </p>
      <ol class="key-line">
        <li>
          <a href="#review">体重が予想どおりに変わったかを見て、nu-tori が推定を直します</a>
        </li>
        <li>
          <a href="#follow">
            体重が変わって体が使うカロリーが変わっても、nu-tori が目安を合わせ直します
          </a>
        </li>
        <li>
          <a href="#steady">体重計の数字が一時的に上下しても、nu-tori は目安を大きく変えません</a>
        </li>
      </ol>
    </div>
    <p>
      あなたがするのは、毎朝同じころに体重を量ることと、食べたものを撮ることだけです。1日の分をなるべく全部記録すると、目安は早くあなたの体に合います。
    </p>

    {/* ADR-0007（docs/adr/0007-expenditure-from-weight-trend.md）、server/src/weekly-review/domain/compute-reviewed-expenditure/compute-reviewed-expenditure.ts */}
    <h2 id="review">1. 体重が予想どおりに変わったかを見て、nu-tori が推定を直します</h2>
    <p>
      nu-tori
      は毎週月曜に、先週あなたが食べた量から、体重がどれだけ変わるはずだったかを予想し、実際の体重と比べます。
    </p>
    <ul>
      <li>実際の体重が予想より重いほうにずれたら、nu-tori は推定を下げます</li>
      <li>実際の体重が予想より軽いほうにずれたら、nu-tori は推定を上げます</li>
    </ul>
    <p>nu-tori は、運動の記録を使いません。運動で使った分も、体重の動きに表れるからです。</p>
    <h3>Aさんの例</h3>
    <p>
      Aさんは、{person.ageYears} 歳・身長 {person.heightCentimeters} cm・体重{" "}
      {kg(initial.startingWeightTrendKg, 1)} kg の男性で、ほぼ座り仕事です。nu-tori
      は、Aさんの最初の推定消費カロリーを式で出し、{kcal(initial.kcal)} kcal
      としました。Aさんの目標は{person.goalWeeks}週で {kg(person.targetWeightKg, 1)} kg
      まで減らすことで、最初の1日の目安は {kcal(initial.guideKcal)} kcal
      でした。ここでは、Aさんの体が本当に使うカロリーを {kcal(firstDay.trueExpenditureKcal)} kcal
      とします。ただ、この本当の値は、Aさん本人にも nu-tori にも分かりません。nu-tori
      に分かるのは、Aさんが食べた量と、体重の動きだけです。
    </p>
    {/* 式の当たり方は出典の Frankenfield 2005、係数の幅は FAO/WHO/UNU 2004 の表 5.3 */}
    <p>
      身長や体重から出す式は、粗い見積もりです。安静にしているときに使うカロリーの式は、比べられた式の中でいちばん当たる
      Mifflin-St Jeor
      の式でも、人によっては実測から1割以上外れます。そこに掛けるふだんの動きの多さの係数も、座りがちか軽い活動の暮らしだけで{" "}
      {sedentaryOrLightActivityFactorRange.lowest.toFixed(2)}〜
      {sedentaryOrLightActivityFactorRange.highest.toFixed(2)} と幅があり、Aさんなら約{" "}
      {kcal(activityFactorRangeKcalSpread)} kcal の幅になります。だから nu-tori
      は、最初の推定をそのまま使い続けず、あなたが食べた量と体重の動きに合わせて直していきます。
    </p>
    <p>
      1週目（{monthDay(exampleReview.weekFirstDay)}〜{dayOfMonth(exampleReview.weekLastDay)}
      日）に、Aさんが食べた量の平均は {kcal(exampleReview.averageEnergyIntakeKcal)} kcal
      で、その週の推定消費カロリーは {kcal(exampleReview.previousExpenditureKcal)} kcal
      でした。nu-tori はこの差から、Aさんの体重の傾向（毎朝の体重をならした値。3 で説明します）が{" "}
      {kg(exampleReview.predictedWeightChangeKg, 2)} kg
      減ると予想しました。実際の体重の傾向は、減らずに {kg(exampleReview.actualWeightChangeKg, 2)}{" "}
      kg 増え、予想とのずれは {kg(exampleReview.deviationKg, 2)} kg でした。
    </p>
    <ReviewFigure caption="Aさんの1週目です。点線が nu-tori の予想、実線が実際の体重の傾向です。" />
    <p>nu-tori は、このずれから、推定消費カロリーを次のように直しました。</p>
    <ReviewEquation />
    <p>
      nu-tori
      がこれを毎週くり返すと、Aさんの推定消費カロリーは、Aさんの体が本当に使うカロリー（点線）に近づきます。
    </p>
    <WeeksFigure
      labels={{
        description:
          "推定消費カロリーが毎週の見直しで本当に使うカロリーに近づき、1日の目安もそれに沿って下がる",
        estimate: ["推定消費", "カロリー"],
        guide: ["1日の目安"],
        truth: "本当に使うカロリー",
        emphasized: "estimate",
      }}
      caption="Aさんが使い始めてから5週目までです。推定消費カロリーが毎週直り、1日の目安もそれに合わせて下がります。"
    />

    <h2 id="follow">
      2. 体重が変わって体が使うカロリーが変わっても、nu-tori が目安を合わせ直します
    </h2>
    <p>
      体重が変わると、あなたの体が1日に使うカロリーも変わります。体が軽くなるほど、体を保ち、動かすのに要るカロリーが減り、重くなるほど増えるからです。そのため、同じ量を食べ続けると、体重の変わり方はだんだん緩くなります。
    </p>
    <p>
      nu-tori は、この分も 1
      と同じ毎週の見直しで推定消費カロリーに反映し、1日の目安を出し直します。あなたが計算し直す必要はありません。
    </p>
    <h3>Aさんの例</h3>
    <p>
      Aさんの体が本当に使うカロリーは、4週間で体重が減るにつれて、
      {kcal(firstDay.trueExpenditureKcal)} kcal から {kcal(lastDay.trueExpenditureKcal)} kcal
      に減りました。もしAさんが、4週目の1日の目安 {kcal(lastReview.guideKcal)} kcal
      を見直さずに食べ続けると、体重は1年目に{" "}
      {kg(plateauStart.trueWeightKg - plateauAfterOneYear.trueWeightKg, 1)} kg 減りますが、2年目には{" "}
      {kg(plateauAfterOneYear.trueWeightKg - plateauAfterTwoYears.trueWeightKg, 1)} kg
      しか減りません。
    </p>
    <PlateauFigure
      caption={`Aさんが ${kcal(lastReview.guideKcal)} kcal を2年食べ続けたときの体重です。体重が 1 kg 減ると、Aさんの体が1日に使うカロリーが ${person.trueExpenditureKcalPerKg} kcal 減ると仮定しました。`}
    />

    {/* server/src/weight-trend/domain/compute-weight-trend.ts、server/src/weekly-review/domain/compute-reviewed-expenditure/compute-reviewed-expenditure.ts、server/src/daily-guide/domain/maximum-weekly-change-kcal.ts、server/src/weekly-review/domain/judge-review-week/judge-review-week.ts */}
    <h2 id="steady">3. 体重計の数字が一時的に上下しても、nu-tori は目安を大きく変えません</h2>
    <p>
      外食した翌朝は、体重計の数字が 0.5〜1 kg
      増えていることがあります。増えたのは脂肪ではなく、食べた物や体の水分です。nu-tori
      は、こうした一時的な増減で目安を大きく変えないように、次の4つの決まりを守ります。
    </p>
    <h3>nu-tori は、毎朝の体重をならした「体重の傾向」を見ます</h3>
    <p>
      nu-tori
      は、1日ごとの体重ではなく、毎朝の体重をならした体重の傾向の動きを、予想と比べます。たとえば、Aさんの毎朝の体重は日によって
      0.5 kg ほど上下しましたが、Aさんの体重の傾向はなめらかに動きました。
    </p>
    <TrendFigure caption="Aさんの、毎朝の体重（点）と体重の傾向（線）です。" />
    <h3>nu-tori は、推定消費カロリーを、ずれの一部ずつ直します</h3>
    <p>
      nu-tori
      は、1週のずれの分を、一度に全部は推定消費カロリーに反映しません。使い始めは推定がまだ確かでないので大きく直し、見直しを重ねて推定が確かになるほど、小さく直します。食事を記録した日が少ない週も、小さく直します。たとえば、Aさんの1週目のずれは、1日あたりにすると約{" "}
      {kcal(exampleReview.deviationKcalPerDay)} kcal でした。nu-tori は、そのうち{" "}
      {toRoundedPercent(exampleReview.gain)}% の約 {kcal(exampleReview.adjustedKcal)} kcal
      を推定消費カロリーから下げるところを、下の1回の上限の 250 kcal
      で止めました。4週目の見直しでは、直す割合は {toRoundedPercent(lastReview.gain)}%
      まで小さくなりました。
    </p>
    <p>
      nu-tori は、1回の見直しで推定消費カロリーを 250 kcal
      より大きく動かしません。使い始めは直す割合が大きいので、記録の抜けや体重のぶれがあった1週の分が、そのまま大きく乗らないようにするためです。
    </p>
    <h3>nu-tori は、1日の目安を1週に 150 kcal までしか変えません</h3>
    <p>
      nu-tori は、毎週の見直しで、1日の目安を前の週から 150 kcal
      より大きく上げ下げしません。たとえば、Aさんの1週目と2週目の見直しでは、決まりどおりに出すと1日の目安が
      150 kcal より大きく下がるところでした。nu-tori は、どちらの週も 150 kcal
      下げるところで止めました。
    </p>
    <h3>nu-tori は、記録が少ない週の見直しを見送ります</h3>
    <p>
      nu-tori は、体重の記録が無い週と、食事を記録した日が 4
      日に満たない週の見直しを見送り、推定消費カロリーと1日の目安を前の週のままにします。食べた量と体重の動きから見て、体が使ったカロリーがありえないほど少なくなる週も、食事の記録が抜けているとみなして見送ります。
    </p>

    <h2>計算の決まり</h2>
    <p>ここからは、ここまでに説明した計算の、細かい決まりです。</p>

    {/* server/src/expenditure-estimate/domain/compute-initial-expenditure-estimate/（compute-initial-expenditure-estimate.ts・compute-back-calculated-expenditure.ts・compute-activity-factor.ts）、server/src/expenditure-estimate/domain/exclude-partially-recorded-days/、server/src/domain/kilocalories-per-kilogram.ts */}
    <h3>記録が足りるとき、nu-tori は最初の推定消費カロリーを、食べた量と体重から逆算します</h3>
    <p>
      nu-tori は、今日を除く直前の 28
      日に、あなたが食べた量の1日の平均から、体重の傾向が変わった分を差し引いて、推定消費カロリーを出します。nu-tori
      は、体重 1 kg の増減を 7,700 kcal とみなします。たとえば、体重の傾向が1日に 0.1 kg
      ずつ減っていたなら、推定消費カロリーは、食べた量の平均に 770 kcal を足した値です。
    </p>
    <p>
      食べた量には、nu-tori を使い始めた日からは nu-tori
      の食事の記録を使い、使い始める前の日はヘルスケアの摂取エネルギーを使います。nu-tori
      が逆算するには、次の2つが要ります。
    </p>
    <ul>
      <li>
        食べた量のある日が 14
        日以上あること。ただし、食べた量がほかの日の中ほどの値の半分に満たない日（1食だけ記録した日など）は、記録の途中とみなして数えません
      </li>
      <li>体重を記録した日が 4 日以上あり、最初の日から最後の日まで 14 日以上あること</li>
    </ul>
    <h3>
      記録が足りないとき、nu-tori は最初の推定消費カロリーを、身長・体重・年齢・性別から式で出します
    </h3>
    <p>
      nu-tori は、まず、あなたの体が安静にしているときに使うカロリーを、Mifflin-St Jeor
      の式で出します。式に使う体重は、目標を始める日の体重の傾向です。nu-tori
      は、その値に、ふだんの動きの多さに合わせた係数を掛けます。
    </p>
    <ul>
      <li>
        ヘルスケアから歩数を読めるとき: nu-tori は係数を、直前 28
        日のうち歩いた日の、平均の歩数で決めます。5,000 歩未満なら 1.4、10,000 歩未満なら
        1.55、それ以上なら 1.7 です
      </li>
      <li>
        歩数を読めないとき: nu-tori は、あなたに次の3つから選んでいただきます。ほぼ座り仕事なら
        1.4、立ち仕事が多いなら 1.55、よく動くなら 1.7 です
      </li>
    </ul>
    <p>
      たとえば、Aさんの体が安静にしているときに使うカロリーは、式で {kcal(initial.restingKcal)} kcal
      でした。nu-tori はAさんの歩数を読めず、Aさんは「ほぼ座り仕事」を選んだので、nu-tori は{" "}
      {person.activityFactor} を掛けて、最初の推定消費カロリーを {kcal(initial.kcal)} kcal
      としました。
    </p>
    <p>
      身長・年齢・性別のうち、ヘルスケアから読めない値は、あなたにアプリで入れていただきます。nu-tori
      は、身体データと、使い始める前の摂取エネルギーを、この計算にだけ使い、保存しません。
    </p>

    {/* server/src/daily-guide/domain/compute-daily-guide-energy/compute-daily-guide-energy.ts、server/src/daily-guide/domain/compute-required-pace.ts、server/src/goal/domain/weekly-pace-rates.ts、server/src/goal/domain/maintenance-band-kg.ts、server/src/daily-guide/domain/minimum-daily-guide-energy-kcal.ts、server/src/daily-guide/domain/maximum-weekly-change-kcal.ts、server/src/daily-guide/domain/round-to-fifty-kcal.ts */}
    <h3>nu-tori は、期限までに目標体重へ届く速さから、1日の目安を出します</h3>
    <p>
      nu-tori は、期限の日までに目標体重へ届くには、体重の傾向を1日に何 kg
      ずつ変えればよいかを出し、それに 7,700 kcal/kg
      を掛けます。体重を減らす目標では、推定消費カロリーからこの分を引き、体重を増やす目標では足します。nu-tori
      は、出した値を 50 kcal 単位に丸めます。
    </p>
    <p>
      たとえば、Aさんは {person.daysFromStartToDeadline} 日で {kg(initial.startingWeightTrendKg, 1)}{" "}
      kg から {kg(person.targetWeightKg, 1)} kg まで減らすので、体重の傾向を1日に約{" "}
      {initial.requiredPaceKgPerDay.toFixed(3)} kg ずつ減らす必要がありました。これは1日 約{" "}
      {kcal(initial.requiredPaceKcalPerDay)} kcal にあたります。nu-tori は、{kcal(initial.kcal)}{" "}
      kcal からこれを引いた約 {kcal(initial.unroundedGuideKcal)} kcal を丸めて、最初の1日の目安を{" "}
      {kcal(initial.guideKcal)} kcal としました。
    </p>
    <p>
      体重を保つ目標では、体重の傾向が目標体重の ±0.7 kg の中にあれば、nu-tori
      は1日の目安を推定消費カロリーと同じにします。体重の傾向がその幅から外れたら、nu-tori
      は、体重の傾向を1週間に 0.15% の速さで目標体重へ戻す分だけ、1日の目安を少なく（多く）します。
    </p>
    <h3>nu-tori は、無理な減らし方にならないように、1日の目安に上限と下限を当てます</h3>
    <ul>
      <li>
        体重を変える速さの上限: nu-tori は、体重を1週間に、目標を始めた日の体重の傾向の
        0.75%（減量）・0.5%（増量）より速く変える目安にしません。期限までの日が少なくても、無理な速さにはしません
      </li>
      <li>1日の目安の下限: nu-tori は、1日の目安を 1,200 kcal より低くしません</li>
      <li>
        1週の変化の幅: nu-tori は、毎週の見直しで、1日の目安を前の週から 150 kcal
        より大きく上げ下げしません
      </li>
    </ul>

    {/* server/src/daily-guide/domain/compute-macronutrient-guides/compute-macronutrient-guides.ts */}
    <h3>nu-tori は、1日の目安から P・F・C の目安を出します</h3>
    <ul>
      <li>
        P（たんぱく質）: 目標体重 1 kg あたり 1.6 g です。ただし、1日の目安の 35%
        を超えないようにします
      </li>
      <li>F（脂質）: 1日の目安の 25% です</li>
      <li>C（炭水化物）: 1日の目安から P と F の分を引いた残りです</li>
    </ul>
    <p>nu-tori は、1 g を、P と C は 4 kcal、F は 9 kcal として数え、どれも 5 g 単位に丸めます。</p>

    {/* server/src/weekly-review/domain/judge-review-week/judge-review-week.ts、server/src/weekly-review/domain/compute-reviewed-expenditure/compute-reviewed-expenditure.ts、server/src/daily-guide/domain/compute-reviewed-daily-guide/compute-reviewed-daily-guide.ts */}
    <h3>nu-tori は、毎週月曜に、推定消費カロリーと1日の目安を見直します</h3>
    <ol>
      <li>
        nu-tori
        は、前の週（月曜から日曜）にあなたが食べた量の平均と、その週の推定消費カロリーから、体重の傾向がどれだけ変わるはずだったかを予想します。比べる体重の傾向の変化は、その前の週に最後に体重を記録した日から、前の週に最後に記録した日までのものです。その前の週に記録が無いときは、その前の週の日曜の体重の傾向（それも無ければ前の週の月曜）から測ります。予想もその日数の分を出します
      </li>
      <li>
        nu-tori
        は、その予想を実際の体重の傾向の変化と比べ、ずれの一部だけ推定消費カロリーを動かします。動かす割合は、推定消費カロリーがどれだけ確かかと、1週の比べ方がどれだけぶれるかから決めます（カルマンフィルタという計算の方法です）。推定が確かでないほど、比べ方のぶれが小さいほど、大きく動かします
      </li>
      <li>
        nu-tori は、最初の推定のぶれを、式で出したときは 400
        kcal、使い始める前の記録から逆算したときは 200 kcal とみなします。体が使うカロリーは1週に 40
        kcal
        ほど変わりうるとみなして、毎週ぶれを少し大きくし、見直すたびに小さくします。見送った週は、ぶれを大きくするだけです
      </li>
      <li>
        nu-tori は、1週の比べ方のぶれを、食事を7日とも記録した週で 200 kcal
        とみなし、記録した日が少ない週ほど大きくみなします
      </li>
      <li>nu-tori は、1回の見直しで推定消費カロリーを動かす量を、250 kcal までにします</li>
      <li>nu-tori は、新しい推定消費カロリーで、1日の目安を出し直します</li>
    </ol>
    <p>
      たとえば、Aさんは最初の推定を式で出し、食事を毎週7日とも記録したので、動かす割合は1週目から順に{" "}
      {reviews.map(({ gain }) => `${toRoundedPercent(gain)}%`).join("、")} でした。
    </p>
    <h3>nu-tori は、記録が少ない週の見直しを見送ります</h3>
    <p>
      nu-tori
      は、次のどれかに当たる週の見直しを見送り、推定消費カロリーと1日の目安を前の週のままにします。
    </p>
    <ul>
      <li>
        あなたが nu-tori を使い始めて 7
        日に満たない（最初の推定消費カロリーを逆算したときは、この決まりを当てません）
      </li>
      <li>
        その週に、体重の記録が無い（初めての体重の記録が、その週の月曜の1回だけのときも含みます）
      </li>
      <li>その週に、食事を記録した日が 4 日に満たない（1食だけ記録した日などは数えません）</li>
      <li>
        その週に食べた量の平均から、体重の傾向の変化を1日あたりの kcal
        にした分を引いた値（体が使ったカロリーにあたります）が、最初の推定消費カロリーの 0.6
        倍に満たない。基礎代謝をおおきく下回り、体がそれだけしか使わないことはないので、食事の記録が抜けているとみなします
      </li>
    </ul>

    {/* アプリの「1日の目安の出典」（ios/NuTori/DailyGuide/DailyGuideCitationScreen.swift）と同じ出典を同じ並びで挙げ、「nu-tori が決めたもの」も同じ項目にする（#900） */}
    <h2 id="sources">出典</h2>
    <p>
      nu-tori は、ここまでの計算の決まりを、次の資料をもとに決めました。資料の値をどう当てはめるかは
      nu-tori が決めています。
    </p>
    <h3>推定消費カロリー</h3>
    <ul>
      <li>
        安静にしているときに使うカロリーの式: Mifflin MD, St Jeor ST, et al. A new predictive
        equation for resting energy expenditure in healthy individuals. Am J Clin Nutr.
        1990;51(2):241-247.{" "}
        <a href="https://doi.org/10.1093/ajcn/51.2.241">doi:10.1093/ajcn/51.2.241</a>
      </li>
      <li>
        その式が個人にどれだけ当たるか: Frankenfield D, Roth-Yousey L, Compher C. Comparison of
        predictive equations for resting metabolic rate in healthy nonobese and obese adults: a
        systematic review. J Am Diet Assoc. 2005;105(5):775-789.{" "}
        <a href="https://doi.org/10.1016/j.jada.2005.02.005">doi:10.1016/j.jada.2005.02.005</a>
      </li>
      <li>
        ふだんの動きの多さの係数（1.4・1.55・1.7）: FAO/WHO/UNU. Human energy requirements. FAO Food
        and Nutrition Technical Report Series 1. 2004（表 5.3。座りがちか軽い活動は
        1.40〜1.69、活動的は 1.70〜1.99）。nu-tori は、この幅の中から値を選びました。{" "}
        <a href="https://www.fao.org/4/y5686e/y5686e07.htm">FAO の第5章</a>
      </li>
      <li>
        歩数で動きの多さを分ける境（5,000 歩・10,000 歩）: Tudor-Locke C, Bassett DR Jr. How many
        steps/day are enough? Preliminary pedometer indices for public health. Sports Med.
        2004;34(1):1-8。歩数から係数への当てはめは nu-tori が決めました。{" "}
        <a href="https://doi.org/10.2165/00007256-200434010-00001">
          doi:10.2165/00007256-200434010-00001
        </a>
      </li>
      <li>
        体重 1 kg の増減を 7,700 kcal とみなすこと: Wishnofsky M. Caloric equivalents of gained or
        lost weight. Am J Clin Nutr. 1958;6(5):542-546（1 ポンドを 3,500 kcal とする）。{" "}
        <a href="https://doi.org/10.1093/ajcn/6.5.542">doi:10.1093/ajcn/6.5.542</a>
      </li>
      <li>
        この値は、長く続けると体の使うカロリーが変わってずれることがあります。nu-tori
        は、毎週の見直しでこのずれを直します: Hall KD. What is the required energy deficit per unit
        weight loss? Int J Obes. 2008;32(3):573-576.{" "}
        <a href="https://doi.org/10.1038/sj.ijo.0803720">doi:10.1038/sj.ijo.0803720</a>
      </li>
    </ul>
    <h3>1日の目安</h3>
    <ul>
      <li>
        体重を減らす速さの上限（1週間に体重の 0.75%）: Helms ER, Aragon AA, Fitschen PJ.
        Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and
        supplementation. J Int Soc Sports Nutr. 2014;11:20（1週間に 0.5〜1%）。{" "}
        <a href="https://doi.org/10.1186/1550-2783-11-20">doi:10.1186/1550-2783-11-20</a>
      </li>
      <li>
        体重を増やす速さの上限（1週間に体重の 0.5%）: Iraki J, Fitschen P, Espinar S, Helms E.
        Nutrition recommendations for bodybuilders in the off-season: a narrative review. Sports.
        2019;7(7):154（初めての人と中くらいの人に、1週間に 0.25〜0.5%）。{" "}
        <a href="https://doi.org/10.3390/sports7070154">doi:10.3390/sports7070154</a>
      </li>
      <li>
        1日の目安の下限（1,200 kcal）: Jensen MD, et al. 2013 AHA/ACC/TOS guideline for the
        management of overweight and obesity in adults. Circulation. 2014;129(25 Suppl
        2):S102-S138（女性に 1,200〜1,500 kcal、男性に 1,500〜1,800 kcal）。nu-tori
        は、女性の幅の下端を、誰にでも当てる下限にしました。男性には低めの下限です。{" "}
        <a href="https://doi.org/10.1161/01.cir.0000437739.71477.ee">
          doi:10.1161/01.cir.0000437739.71477.ee
        </a>
      </li>
    </ul>
    <h3>P・F・C の目安</h3>
    <ul>
      <li>
        たんぱく質（目標体重 1 kg あたり 1.6 g）: Morton RW, et al. A systematic review,
        meta-analysis and meta-regression of the effect of protein supplementation on resistance
        training-induced gains in muscle mass and strength in healthy adults. Br J Sports Med.
        2018;52(6):376-384（筋力トレーニングをする人で、1日に体重 1 kg あたり 1.62 g
        より多くとっても、除脂肪量の増え方は変わらなかった）。{" "}
        <a href="https://doi.org/10.1136/bjsports-2017-097608">doi:10.1136/bjsports-2017-097608</a>
      </li>
      <li>
        脂質と炭水化物の割合: 厚生労働省「日本人の食事摂取基準（2025年版）」の目標量（成人で、脂質は
        20〜30%、炭水化物は 50〜65%、たんぱく質は 13〜20%（50〜64 歳は 14〜20%、65 歳以上は
        15〜20%））。F の 25% はこの幅の中です。P を目標体重から出すので、P はこの幅より多く、C
        はこの幅より少なくなることがあります。{" "}
        <a href="https://www.mhlw.go.jp/stf/newpage_44138.html">厚生労働省のページ</a>
      </li>
      <li>
        グラムからカロリーへの換算（4・9・4 kcal/g）: FAO. Food energy – methods of analysis and
        conversion factors. FAO Food and Nutrition Paper 77. 2003.{" "}
        <a href="https://www.fao.org/4/y5022e/y5022e04.htm">FAO の第3章</a>
      </li>
    </ul>
    <h3>nu-tori が決めたもの</h3>
    <p>
      次の決まりは、資料に拠らず nu-tori
      が決めました。使っていただいた記録を見て、これから直すことがあります。
    </p>
    <ul>
      <li>毎週の見直しで、1日の目安を前の週から変える幅（150 kcal）</li>
      <li>
        毎週の見直しで、推定消費カロリーを直す割合（最初の推定のぶれ・1週に体が使うカロリーが変わる大きさ・1週の比べ方のぶれ）
      </li>
      <li>毎週の見直しで、推定消費カロリーを1回に動かす幅（250 kcal）</li>
      <li>
        食べた量と体重の変化から出した消費がこれより少ないと、記録が抜けているとみなして見直しを見送る下限（最初の推定消費カロリーの
        0.6 倍）
      </li>
      <li>毎朝の体重のならし方</li>
      <li>逆算と見直しに要る記録の日数（14 日・4 日など）</li>
      <li>体重を保つ目標で保つ幅（±0.7 kg）と、戻す速さ（1週間に 0.15%）</li>
    </ul>

    <h2>医療の助言ではありません</h2>
    <p>このページの内容は、医療の助言ではありません。持病のある方は、医師に相談してください。</p>
  </>
);
