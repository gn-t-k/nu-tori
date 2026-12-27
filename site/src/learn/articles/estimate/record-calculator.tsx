import { Calculator, NumberField } from "./calculator";
import { examplePerson } from "./example-person";
import { HeightField } from "./height-field";
import { SexField } from "./sex-field";

export const RecordCalculator = () => (
  <Calculator
    name="record"
    title="3週間の記録から自分の消費カロリーを出す"
    note="例の数字が入っています。自分の数字に書き換えるとすぐ計算されます。"
    incompleteMessage="身長・食事の1日平均・1週目と3週目の平均体重をすべて入力してください。"
    invalidMessage="数字が大きすぎるか小さすぎます。身長は 120〜220 cm、体重は 30〜250 kg、食べた量や結果は 500〜8,000 kcal の範囲か確かめてください。"
    answer={
      <>
        自分の1日の消費カロリー（目安）
        <strong data-expenditure />
        <div data-loss>
          次に食べる量の目安 <b data-intake />
        </div>
        <div data-no-loss hidden>
          {
            "消費カロリーが女性 1,200 kcal・男性 1,500 kcal 以下の場合や、痩せ気味（BMI 18.5 未満）の場合は、次に食べる量の目安を表示していません。"
          }
        </div>
      </>
    }
  >
    <SexField />
    <HeightField />
    <NumberField
      name="intake"
      label="食事1日平均（1〜21日目）"
      unit="kcal"
      example={examplePerson.averageIntakeKcal.toLocaleString("en-US")}
    />
    <NumberField
      name="first-week"
      label="体重平均（1〜7日目）"
      unit="kg"
      example={examplePerson.firstWeekAverageKg.toFixed(1)}
    />
    <NumberField
      name="third-week"
      label="体重平均（15〜21日目）"
      unit="kg"
      example={examplePerson.thirdWeekAverageKg.toFixed(1)}
    />
  </Calculator>
);
