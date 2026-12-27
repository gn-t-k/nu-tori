import { Calculator, NumberField } from "./calculator";
import { examplePerson } from "./example-person";

export const RecordCalculator = () => (
  <Calculator
    name="record"
    title="自分の記録で計算する"
    answer={
      <>
        自分の1日の消費カロリー
        <strong data-expenditure />
        <div data-loss>
          次に食べる量 <b data-intake />
        </div>
        <div data-no-loss hidden>
          これより減らす目安は出しません。
        </div>
        <small>性別と身長は、上の欄のものを使います。</small>
      </>
    }
    invalidMessage="数字を確かめてください。体重には、1週間の平均を入れます。"
  >
    <NumberField
      name="intake"
      label="食べた量の1日平均（3週間）"
      unit="kcal"
      example={examplePerson.averageIntakeKcal.toLocaleString("en-US")}
    />
    <NumberField
      name="first-week"
      label="平均体重（1〜7日目）"
      unit="kg"
      example={examplePerson.firstWeekAverageKg.toFixed(1)}
    />
    <NumberField
      name="third-week"
      label="平均体重（15〜21日目）"
      unit="kg"
      example={examplePerson.thirdWeekAverageKg.toFixed(1)}
    />
  </Calculator>
);
