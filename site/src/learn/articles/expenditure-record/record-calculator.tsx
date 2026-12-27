import { Calculator, NumberField } from "../estimate/calculator";
import { examplePerson } from "../estimate/example-person";

export const RecordCalculator = () => (
  <Calculator
    name="record"
    title="3週間の記録から消費カロリーを計算する"
    note="例の数字が入っています。自分の数字に書き換えると計算できます。"
    privacyNote="入力内容は保存も送信もしません。"
    incompleteMessage="すべての欄に数字を入れると、ここに計算結果が出ます。"
    invalidMessage="入力した数字や計算結果が、想定の範囲（身長 120〜220 cm、体重 30〜250 kg、カロリー 500〜8,000 kcal）から外れています。桁の間違いなどがないか確かめてください。"
    answer={
      <>
        {"自分の1日の消費カロリー（目安）"}
        <strong data-expenditure />
        <div data-loss>
          次に食べる量の目安 <b data-intake />
        </div>
        <div data-no-loss hidden>
          {
            "消費カロリーが下限（女性 1,200・男性 1,500 kcal）以下の方や、身長と体重から出す体格の目安（BMI）が 18.5 未満の痩せ気味の方には、減らす目安は出していません。"
          }
        </div>
        <small>
          {
            "性別と身長は消費カロリーの計算には使わず、食べる量の下限と、もともと痩せ気味でないかを確かめるために使っています。"
          }
        </small>
      </>
    }
  >
    <label>
      性別
      <select data-field="sex">
        <option value="male">男性</option>
        <option value="female">女性</option>
      </select>
    </label>
    <NumberField
      name="height"
      label="身長"
      unit="cm"
      example={`${examplePerson.heightCentimeters}`}
    />
    <NumberField
      name="intake"
      label="1〜21日目の食事の1日平均"
      unit="kcal"
      example={examplePerson.averageIntakeKcal.toLocaleString("en-US")}
    />
    <NumberField
      name="first-week"
      label="1〜7日目の平均体重"
      unit="kg"
      example={examplePerson.firstWeekAverageKg.toFixed(1)}
    />
    <NumberField
      name="third-week"
      label="15〜21日目の平均体重"
      unit="kg"
      example={examplePerson.thirdWeekAverageKg.toFixed(1)}
    />
  </Calculator>
);
