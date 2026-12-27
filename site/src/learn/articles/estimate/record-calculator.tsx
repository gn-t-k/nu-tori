import { Calculator, NumberField } from "./calculator";
import { examplePerson } from "./example-person";

export const RecordCalculator = () => (
  <Calculator
    name="record"
    title="3週間の記録から消費カロリーを見積もる"
    incompleteMessage="食事の平均と、1週目・3週目の平均体重をすべて入力してください。"
    invalidMessage="数字が大きすぎるか小さすぎます。単位や桁に間違いがないか確かめてください。"
    answer={
      <>
        自分の1日の消費カロリー（目安）
        <strong data-expenditure />
        <div data-loss>
          次に食べる目安 <b data-intake />
        </div>
        <div data-no-loss hidden>
          {
            "消費カロリーそのものが下限（女性 1,200 kcal・男性 1,500 kcal）以下の場合や、痩せ気味（BMI 18.5 未満）の場合は、次に食べる目安を表示していません。"
          }
        </div>
        <small>
          {
            "下限と体格（BMI）の判定に、上の計算欄の性別と身長を使います。ページを開き直したときは、先に上の2つもご自分の値に書き換えてください。"
          }
        </small>
      </>
    }
  >
    <NumberField
      name="intake"
      label="食事の1日平均（1〜21日目）"
      unit="kcal"
      example={examplePerson.averageIntakeKcal.toLocaleString("en-US")}
    />
    <NumberField
      name="first-week"
      label="1週目平均体重（1〜7日目）"
      unit="kg"
      example={examplePerson.firstWeekAverageKg.toFixed(1)}
    />
    <NumberField
      name="third-week"
      label="3週目平均体重（15〜21日目）"
      unit="kg"
      example={examplePerson.thirdWeekAverageKg.toFixed(1)}
    />
  </Calculator>
);
