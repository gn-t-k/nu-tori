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
      </>
    }
    invalidMessage="数字を確かめてください。体重には、1週間の平均を入れます。"
  >
    <NumberField
      name="intake"
      label="食べた量の1日平均"
      unit="kcal"
      example={examplePerson.averageIntakeKcal.toLocaleString("en-US")}
    />
    <NumberField
      name="first-week"
      label="1週目の平均体重"
      unit="kg"
      example={examplePerson.firstWeekAverageKg.toFixed(1)}
    />
    <NumberField
      name="third-week"
      label="3週目の平均体重"
      unit="kg"
      example={examplePerson.thirdWeekAverageKg.toFixed(1)}
    />
  </Calculator>
);
