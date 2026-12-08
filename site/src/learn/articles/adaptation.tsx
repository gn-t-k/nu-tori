import { dailyGuideExample } from "../../daily-guide-example/daily-guide-example";
import { formatExampleValue } from "../../daily-guide-example/format-example-value";
import type { LearnArticle } from "../learn-article";
import { PlateauFigure } from "./adaptation/plateau-figure";

// 「nu-tori では」の決まりの文は、書いたときのサーバーのドメイン層のコードに合わせた（server/src/weekly-review/domain/compute-reviewed-expenditure/compute-reviewed-expenditure.ts、server/src/daily-guide/domain/maximum-weekly-change-kcal.ts、server/src/daily-guide/domain/minimum-daily-guide-energy-kcal.ts）。サーバーで値や決まりを変えたら、同じ PR でここを直す
export const adaptation: LearnArticle = {
  slug: "adaptation",
  question: "停滞期はなぜ起きる？体重が減ると消費カロリーも減る",
  description:
    "体重が減ると、体を保ち動かすのに消費するカロリーも減ります。同じ量を食べ続けると体重の減り方が緩やかになる理由と、nu-tori が毎週の見直しでそれを追いかける仕組みを、研究をもとに説明します。",
  Lead: () => (
    <>
      <p>
        ダイエットを始めてしばらくは順調に体重が減っていたのに、同じように食べているのに減らなくなることがあります。体が慣れてしまったのか、何か間違えたのか、と不安になります。
      </p>
      <p>
        体重が減ると、体を保ち、動かすのに消費するカロリーも減ります。同じ量を食べ続けると、消費カロリーとの差が少しずつ縮まり、体重の減り方は緩やかになっていきます。これは失敗ではなく、体重が減ったしるしです。続けて減らすには、1日に食べる量をもう少し減らします。
      </p>
      <p>
        nu-tori
        では、毎週の見直しで消費カロリーの変化を推定に反映し、1日の摂取カロリーの目安を出し直します。あなたが計算し直す必要はありません。
      </p>
    </>
  ),
  claims: [
    {
      heading: "体重が減ると消費カロリーも減る",
      Research: () => {
        const { kcal, kg } = formatExampleValue;
        const {
          person,
          firstDay,
          lastDay,
          lastReview,
          plateauStart,
          plateauAfterOneYear,
          plateauAfterTwoYears,
        } = dailyGuideExample;
        return (
          <>
            <p>
              体が軽くなるほど、体を保ち、動かすのに要るカロリーは減ります。そのため、同じ量を食べ続けると、体重はある体重で止まるまで、だんだんゆっくり減るようになります。大人の体重の変化を計算した研究では、食べる量を1日に約
              24 kcal 変えると、最終的に体重が約 1 kg
              変わり、その半分に届くまでに約1年、ほぼすべてに届くまでに約3年かかると見積もられています。
            </p>
            <p>
              Aさんの例で見てみましょう。Aさんの体が本当に消費するカロリーは、4週間で体重が減るにつれて、
              {kcal(firstDay.trueExpenditureKcal)} kcal から {kcal(lastDay.trueExpenditureKcal)}{" "}
              kcal に減りました。もしAさんが、4週目の1日の目安 {kcal(lastReview.guideKcal)} kcal
              を変えずに食べ続けると、体重は1年目に{" "}
              {kg(plateauStart.trueWeightKg - plateauAfterOneYear.trueWeightKg, 1)} kg
              減りますが、2年目には{" "}
              {kg(plateauAfterOneYear.trueWeightKg - plateauAfterTwoYears.trueWeightKg, 1)} kg
              しか減りません。
            </p>
            <PlateauFigure
              caption={`Aさんが ${kcal(lastReview.guideKcal)} kcal を2年食べ続けたときの体重です。体重が 1 kg 減ると、Aさんの体が1日に消費するカロリーが ${person.trueExpenditureKcalPerKg} kcal 減ると仮定しました。`}
            />
          </>
        );
      },
      NuTori: () => (
        <>
          <p>
            nu-tori
            は、毎週月曜に、先週食べた量から予想した体重の変化と、実際の体重の傾向の変化を比べて、推定消費カロリーを直します。体重が減って消費カロリーが減れば、予想より体重が減らなくなるので、nu-tori
            は推定消費カロリーを下げ、1日の摂取カロリーの目安を出し直します。
          </p>
          <p>
            1日の目安は、1週に 150 kcal までしか変えず、1,200 kcal
            より低くはしません。見直しのたびに、今の体重の傾向から目標体重までの差と、期限までの残りの日数からも、減らす速さを出し直します。
          </p>
        </>
      ),
    },
    {
      heading: "消費カロリーは体重から見込むより大きく減ることがある",
      Research: () => (
        <>
          <p>
            体重を元より 10〜20%
            減らし、その体重を保ってもらった人の消費カロリーを測った研究では、1日の消費カロリーが、脂肪以外の体の重さ
            1 kg あたり 6〜8 kcal
            減っていました。減り方は体重が減ったことから見込むより大きく、太っていた人にも、太っていなかった人にも同じように起きました。体には、減った体重を元に戻そうとする働きがあると考えられています。
          </p>
          <p>
            どのくらい減るかは人によって違い、前もって知ることはできません。分かるのは、食べた量と体重の動きを見続けたときだけです。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            nu-tori
            は、体重から見込んで消費カロリーを下げるのではなく、あなたの食べた量と体重の動きから毎週推定を直します。そのため、見込みより大きく減った分も、あなたに起きた分だけ推定に反映されます。
          </p>
        </>
      ),
    },
  ],
  sources: [
    {
      claim:
        "体重が、消費カロリーより多く食べた分と少なく食べた分の積み重ねで変わり、変わるほど消費カロリーも変わること",
      citation:
        "Hall KD, Sacks G, Chandramohan D, et al. Quantification of the effect of energy imbalance on bodyweight. Lancet. 2011;378(9793):826-837（食べる量を1日に 100 kJ（約 24 kcal）変えると、最終的に体重が約 1 kg 変わる）。",
      url: "https://doi.org/10.1016/S0140-6736(11)60812-X",
      linkLabel: "doi:10.1016/S0140-6736(11)60812-X",
    },
    {
      claim: "減らした体重を保つと、消費カロリーが体重から見込むより大きく減ること",
      citation:
        "Leibel RL, Rosenbaum M, Hirsch J. Changes in energy expenditure resulting from altered body weight. N Engl J Med. 1995;332(10):621-628.",
      url: "https://doi.org/10.1056/NEJM199503093321001",
      linkLabel: "doi:10.1056/NEJM199503093321001",
    },
  ],
  decidedByNuTori: [],
};
