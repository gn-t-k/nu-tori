import { dailyGuideExample } from "../../daily-guide-example/daily-guide-example";
import { formatExampleValue } from "../../daily-guide-example/format-example-value";
import type { LearnArticle } from "../learn-article";

// 「nu-tori では」の決まりの文は、書いたときのサーバーのドメイン層のコードに合わせた（server/src/goal/domain/weekly-pace-rates.ts、server/src/daily-guide/domain/compute-required-pace.ts、server/src/daily-guide/domain/compute-daily-guide-energy/compute-daily-guide-energy.ts、server/src/daily-guide/domain/round-to-fifty-kcal.ts、server/src/daily-guide/domain/minimum-daily-guide-energy-kcal.ts、shared/ の maintenanceBandKg）。サーバーで値や決まりを変えたら、同じ PR でここを直す。
// 対象はダイエットしたい人に絞ったので（#1110）、増量の速さの上限は本文に書かない。出典の並びには、アプリの出典の画面とそろえるため残す
export const pace: LearnArticle = {
  slug: "pace",
  question: "1ヶ月で何キロ減らすのがいい？",
  description:
    "体重を減らすペースの目安は、1週間に体重の 0.5〜1% です。速く減らすほど筋肉も落ちやすいことと、期限と目標体重から1日の摂取カロリーの目安を出す方法を、研究をもとに説明します。",
  Lead: () => (
    <>
      <p>
        ダイエットを始めると、早く結果を出したくなります。ただ、1ヶ月に何キロくらいのペースで減らすのがよいのか、どこからが無理な減らし方なのかは、なかなか分かりません。
      </p>
      <p>
        研究では、体重を減らすペースは1週間に体重の 0.5〜1%
        ほどがよいとされています。それ以上のペースで減らすと、脂肪と一緒に筋肉も落ちやすくなります。体重
        60 kg の人なら、1週間に 0.3〜0.6 kg、1ヶ月にすると約 1.3〜2.6 kg です。
      </p>
      <p>
        nu-tori
        では、期限と目標体重を決めると、達成に必要なペースから1日の摂取カロリーの目安を計算します。減量のペースには上限を設け、1週間に体重の
        0.75% を超える無理な目安にはならないようにしています。
      </p>
    </>
  ),
  claims: [
    {
      heading: "速く減らすほど筋肉も落ちやすい",
      Research: () => (
        <>
          <p>
            体重を減らすときに落ちるのは、脂肪だけではありません。食べる量を大きく減らすほど、筋肉も落ちやすくなります。
          </p>
          <p>
            筋力トレーニングを続けているアスリート24人を、1週間に体重の 0.7% ずつ減らすグループと
            1.4% ずつ減らすグループに分けた研究があります。どちらのグループも体重を約 5.5%
            減らしましたが、ゆっくり減らしたグループは除脂肪体重（脂肪を除いた、筋肉などの重さ）が約
            2%
            増えたのに対し、速く減らしたグループは増えませんでした。この研究などをもとに、1週間に体重の
            0.5〜1% ほどのペースが推奨されています。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            nu-tori
            は、目標を立てるときに、ゆるめ・標準・ハードの3つの目標案を出します。それぞれ、開始時点の体重の傾向（毎朝の体重をならした値）から1週間に
            0.25%・0.5%・0.75% ずつ減らすペースです。体重 60 kg の人なら、ハードでも1週間に 0.45
            kg、1ヶ月（30日）で約 1.9 kg です。
          </p>
          <p>
            目標体重を自分で決めることもできますが、ハードより急なペースの目標は設定できません。期限までの残り日数が少なくなっても、ハードのペースを超えるような厳しい目安にはしません。
          </p>
        </>
      ),
    },
    {
      heading: "期限と目標体重から1日の目安が決まる",
      Research: () => (
        <>
          <p>
            体重 1 kg は約 7,700 kcal にあたるとみなされています。期限までに何 kg
            減らすかが決まれば、1日に消費カロリーより何 kcal 少なく食べればよいかも決まります。
          </p>
          <p>
            たとえば、70日で 7 kg 減らすなら、1日あたり 0.1 kg
            です。1日の摂取カロリーを、消費カロリーより約 770 kcal 少なくすれば目標に届く計算です。
          </p>
        </>
      ),
      NuTori: () => {
        const { kcal, kg } = formatExampleValue;
        const { person, initial } = dailyGuideExample;
        return (
          <>
            <p>
              nu-tori は、期限の日までに目標体重へ届くには、体重の傾向を1日に何 kg
              ずつ減らせばよいかを出し、それに 7,700 kcal
              を掛けます。あなたの推定消費カロリーからこの分を引き、50 kcal
              単位に丸めたものが1日の摂取カロリーの目安です。
            </p>
            <p>
              たとえば、体重 {kg(initial.startingWeightTrendKg, 1)} kg のAさんが {person.goalWeeks}
              週間で {kg(person.targetWeightKg, 1)} kg
              まで減らす目標を立てたとします。減らす量は1日あたり約{" "}
              {initial.requiredPaceKgPerDay.toFixed(3)} kg、カロリーに換算すると約{" "}
              {kcal(initial.requiredPaceKcalPerDay)} kcal 分です。Aさんの推定消費カロリー{" "}
              {kcal(initial.kcal)} kcal からこれを引いて 50 kcal 単位に丸めると、最初の1日の目安は{" "}
              {kcal(initial.guideKcal)} kcal になります。
            </p>
          </>
        );
      },
    },
    {
      heading: "食べる量は減らしすぎない",
      Research: () => (
        <>
          <p>
            米国の肥満診療ガイドラインでは、減量時の食事の目安として、女性は1日 1,200〜1,500
            kcal、男性は1日 1,500〜1,800 kcal
            が挙げられています。食べる量を極端に減らすと、必要な栄養がとりにくくなります。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            nu-tori は、1日の摂取カロリーの目安を 1,200 kcal
            より低くしません。期限が近くて目安がそれより低くなるときも、1,200 kcal で止めます。
          </p>
        </>
      ),
    },
    {
      heading: "体重を保つ目標では目標体重に幅をもたせる",
      Research: () => (
        <>
          <p>
            体重計の数字は、食べた物や体の水分で、日によって 0.5〜1 kg
            ほど上下します。目標体重ぴったりの数字を毎日目指すと、脂肪が増えていなくても、毎日のように食事量を変えることになってしまいます。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            体重を保つ目標では、nu-tori は、体重の傾向が目標体重の ±0.7 kg
            の範囲に収まっているあいだ、1日の目安を推定消費カロリーと同じにします。体重の傾向がその幅から外れたら、1週間に体重の
            0.15%
            という緩やかなペースで目標体重に戻るよう、1日の目安を少し減らしたり増やしたりして調整します。
          </p>
        </>
      ),
    },
  ],
  sources: [
    {
      claim: "体重を減らすペースで、落ちる筋肉の量が変わること",
      citation:
        "Garthe I, Raastad T, Refsnes PE, Koivisto A, Sundgot-Borgen J. Effect of two different weight-loss rates on body composition and strength and power-related performance in elite athletes. Int J Sport Nutr Exerc Metab. 2011;21(2):97-104.",
      url: "https://doi.org/10.1123/ijsnem.21.2.97",
      linkLabel: "doi:10.1123/ijsnem.21.2.97",
    },
    {
      claim: "体重を減らすペースの上限（1週間に体重の 0.75%）",
      citation:
        "Helms ER, Aragon AA, Fitschen PJ. Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. J Int Soc Sports Nutr. 2014;11:20（1週間に 0.5〜1%）。",
      url: "https://doi.org/10.1186/1550-2783-11-20",
      linkLabel: "doi:10.1186/1550-2783-11-20",
    },
    {
      claim: "体重を増やす目標でのペースの上限（1週間に体重の 0.5%）",
      citation:
        "Iraki J, Fitschen P, Espinar S, Helms E. Nutrition recommendations for bodybuilders in the off-season: a narrative review. Sports. 2019;7(7):154（トレーニングの初心者・中級者に、1週間に 0.25〜0.5%）。",
      url: "https://doi.org/10.3390/sports7070154",
      linkLabel: "doi:10.3390/sports7070154",
    },
    {
      claim: "体重 1 kg の増減を約 7,700 kcal とみなすこと",
      citation:
        "Wishnofsky M. Caloric equivalents of gained or lost weight. Am J Clin Nutr. 1958;6(5):542-546（1 ポンドを 3,500 kcal とする）。",
      url: "https://doi.org/10.1093/ajcn/6.5.542",
      linkLabel: "doi:10.1093/ajcn/6.5.542",
    },
    {
      claim: "1日の摂取カロリーの目安の下限（1,200 kcal）",
      citation:
        "Jensen MD, et al. 2013 AHA/ACC/TOS guideline for the management of overweight and obesity in adults. Circulation. 2014;129(25 Suppl 2):S102-S138（女性に 1,200〜1,500 kcal、男性に 1,500〜1,800 kcal）。nu-tori は、女性向けの目安の下限である 1,200 kcal を、性別を問わない共通の下限としています（男性にとっては低めの値です）。",
      url: "https://doi.org/10.1161/01.cir.0000437739.71477.ee",
      linkLabel: "doi:10.1161/01.cir.0000437739.71477.ee",
    },
  ],
  decidedByNuTori: [
    "体重を保つ目標での維持の幅（±0.7 kg）と、幅から外れたときに戻すペース（1週間に体重の 0.15%）",
  ],
};
