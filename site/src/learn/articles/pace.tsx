import { dailyGuideExample } from "../../daily-guide-example/daily-guide-example";
import { formatExampleValue } from "../../daily-guide-example/format-example-value";
import type { LearnArticle } from "../learn-article";

// 「nu-tori では」の決まりの文は、書いたときのサーバーのドメイン層のコードに合わせた（server/src/goal/domain/weekly-pace-rates.ts、server/src/daily-guide/domain/compute-required-pace.ts、server/src/daily-guide/domain/compute-daily-guide-energy/compute-daily-guide-energy.ts、server/src/daily-guide/domain/round-to-fifty-kcal.ts、server/src/daily-guide/domain/minimum-daily-guide-energy-kcal.ts、shared/ の maintenanceBandKg）。サーバーで値や決まりを変えたら、同じ PR でここを直す。
// 対象はダイエットしたい人に絞ったので（#1110）、増量の速さの上限は本文に書かない。出典の並びには、アプリの出典の画面とそろえるため残す
export const pace: LearnArticle = {
  slug: "pace",
  question: "1ヶ月で何キロ減らすのがいい？",
  description:
    "体重を減らす速さの目安は、1週間に体重の 0.5〜1% です。速く減らすほど筋肉も落ちやすいことと、期限と目標体重から1日の摂取カロリーの目安を出す方法を、研究をもとに説明します。",
  Lead: () => (
    <>
      <p>
        ダイエットを始めると、早く結果を出したくなります。けれど、1ヶ月に何キロ減らせばいいのか、どこからが無理な減らし方なのかは、なかなか分かりません。
      </p>
      <p>
        研究では、体重を減らす速さは1週間に体重の 0.5〜1%
        ほどがよいとされています。それより速く減らすと、脂肪と一緒に筋肉も落ちやすくなります。体重
        60 kg の人なら、1週間に 0.3〜0.6 kg、1ヶ月にすると約 1.3〜2.6 kg です。
      </p>
      <p>
        nu-tori
        では、期限と目標体重を決めると、そこへ届く速さから1日の摂取カロリーの目安を出します。速さには上限があり、1週間に体重の
        0.75% より速く減らす目安にはしません。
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
            筋力トレーニングを続けている運動選手24人を、1週間に体重の 0.7% ずつ減らす組と 1.4%
            ずつ減らす組に分けた研究があります。どちらの組も体重を約 5.5%
            減らしましたが、ゆっくり減らした組は筋肉などの脂肪以外の重さが約 2%
            増えたのに対し、速く減らした組は増えませんでした。この研究などをもとに、体重を減らす速さは1週間に体重の
            0.5〜1% ほどがすすめられています。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            nu-tori
            は、目標を立てるときに、ゆるめ・標準・ハードの3つの目標案を出します。目標案は、目標を始める日の体重の傾向（毎朝の体重をならした値）に対して、1週間に
            0.25%・0.5%・0.75% ずつ減らす速さです。体重 60 kg の人なら、ハードでも1週間に 0.45
            kg、1ヶ月（30日）で約 1.9 kg です。
          </p>
          <p>
            目標体重を自分で決めることもできますが、ハードより速い目標にはできません。期限までの日が少なくても、1日の目安はハードの速さを超えて減らしません。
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
            減らすかが決まれば、1日に何 kcal 消費カロリーより少なく食べればよいかも決まります。
          </p>
          <p>
            たとえば、70日で 7 kg 減らすなら、1日あたり 0.1 kg
            です。1日の摂取カロリーを、消費カロリーより約 770 kcal 少なくすれば届く計算です。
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
              週で {kg(person.targetWeightKg, 1)} kg まで減らす目標を立てたとします。1日あたり約{" "}
              {initial.requiredPaceKgPerDay.toFixed(3)} kg、カロリーにすると約{" "}
              {kcal(initial.requiredPaceKcalPerDay)} kcal です。Aさんの推定消費カロリー{" "}
              {kcal(initial.kcal)} kcal からこれを引いて丸め、最初の1日の目安は{" "}
              {kcal(initial.guideKcal)} kcal になりました。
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
            米国の肥満の診療ガイドラインは、体重を減らすための食事として、女性に1日 1,200〜1,500
            kcal、男性に1日 1,500〜1,800 kcal
            を例に挙げています。食べる量を極端に減らすと、必要な栄養がとりにくくなります。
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
      heading: "体重を保つ目標は幅をもって保つ",
      Research: () => (
        <>
          <p>
            体重計の数字は、食べた物や体の水分で、日によって 0.5〜1 kg
            ほど上下します。目標体重ぴったりの数字を毎日目指すと、脂肪が増えていなくても食べる量を変えることになります。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            体重を保つ目標では、nu-tori は、体重の傾向が目標体重の ±0.7 kg
            の中にあるあいだ、1日の目安を推定消費カロリーと同じにします。体重の傾向がその幅から外れたら、1週間に体重の
            0.15% の速さで目標体重へ戻すように、1日の目安を少し減らすか増やします。
          </p>
        </>
      ),
    },
  ],
  sources: [
    {
      claim: "体重を減らす速さで、落ちる筋肉の量が変わること",
      citation:
        "Garthe I, Raastad T, Refsnes PE, Koivisto A, Sundgot-Borgen J. Effect of two different weight-loss rates on body composition and strength and power-related performance in elite athletes. Int J Sport Nutr Exerc Metab. 2011;21(2):97-104.",
      url: "https://doi.org/10.1123/ijsnem.21.2.97",
      linkLabel: "doi:10.1123/ijsnem.21.2.97",
    },
    {
      claim: "体重を減らす速さの上限（1週間に体重の 0.75%）",
      citation:
        "Helms ER, Aragon AA, Fitschen PJ. Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. J Int Soc Sports Nutr. 2014;11:20（1週間に 0.5〜1%）。",
      url: "https://doi.org/10.1186/1550-2783-11-20",
      linkLabel: "doi:10.1186/1550-2783-11-20",
    },
    {
      claim: "体重を増やす目標での速さの上限（1週間に体重の 0.5%）",
      citation:
        "Iraki J, Fitschen P, Espinar S, Helms E. Nutrition recommendations for bodybuilders in the off-season: a narrative review. Sports. 2019;7(7):154（初めての人と中くらいの人に、1週間に 0.25〜0.5%）。",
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
        "Jensen MD, et al. 2013 AHA/ACC/TOS guideline for the management of overweight and obesity in adults. Circulation. 2014;129(25 Suppl 2):S102-S138（女性に 1,200〜1,500 kcal、男性に 1,500〜1,800 kcal）。nu-tori は、女性の幅の下端を、誰にでも当てる下限にしました。男性には低めの下限です。",
      url: "https://doi.org/10.1161/01.cir.0000437739.71477.ee",
      linkLabel: "doi:10.1161/01.cir.0000437739.71477.ee",
    },
  ],
  decidedByNuTori: ["体重を保つ目標で保つ幅（±0.7 kg）と、戻す速さ（1週間に 0.15%）"],
};
