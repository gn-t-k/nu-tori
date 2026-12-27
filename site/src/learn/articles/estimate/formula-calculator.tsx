import { Calculator, NumberField } from "./calculator";
import { examplePerson } from "./example-person";

const activities = [
  { factor: "1.40", label: "ほとんど座って過ごす" },
  { factor: "1.55", label: "立ったり歩いたりもする" },
  { factor: "1.70", label: "ふだん体をよく動かす" },
];

export const FormulaCalculator = () => (
  <Calculator
    name="formula"
    title="1日の消費カロリーと食べる目安を計算する"
    note="例としてAさん（30歳・172 cm・78 kg・座り仕事の男性）の数字が入っています。ご自分の数字に書き換えると答えがすぐ変わります。"
    incompleteMessage="年齢・身長・体重をすべて入力してください。"
    invalidMessage="年齢は 18〜100 歳、身長は 120〜220 cm、体重は 30〜250 kg の範囲で入力してください。"
    answer={
      <>
        1日の消費カロリーの目安
        <ul class="activity-bars">
          {activities.map(({ factor, label }) => (
            <li data-activity={factor}>
              <span>{label}</span>
              <span class="activity-bar">
                <svg viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true">
                  <rect data-bar height="1" />
                </svg>
                <strong data-expenditure />
              </span>
              <span class="activity-intake" data-loss>
                痩せるために食べる目安 <b data-intake />
              </span>
            </li>
          ))}
        </ul>
        <p data-underweight hidden>
          {
            "今の体格は痩せ気味（BMI 18.5 未満）にあたるため、体重を減らすための食べる目安は表示していません。"
          }
        </p>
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
    <NumberField name="age" label="年齢" unit="歳" example={`${examplePerson.ageYears}`} />
    <NumberField
      name="height"
      label="身長"
      unit="cm"
      example={`${examplePerson.heightCentimeters}`}
    />
    <NumberField
      name="weight"
      label="体重"
      unit="kg"
      example={`${examplePerson.startingWeightKg}`}
    />
  </Calculator>
);
