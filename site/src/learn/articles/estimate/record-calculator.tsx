import { Calculator, NumberField } from "./calculator";

export const RecordCalculator = () => (
  <Calculator
    name="record"
    title="自分の記録で計算する"
    answerLabel="自分の1日の消費カロリー"
    invalidMessage="数字を確かめてください。体重には、1週間の平均を入れます。"
  >
    <NumberField name="intake" label="食べた量の1日平均" unit="kcal" />
    <NumberField name="first-week" label="1週目の平均体重" unit="kg" />
    <NumberField name="third-week" label="3週目の平均体重" unit="kg" />
  </Calculator>
);
