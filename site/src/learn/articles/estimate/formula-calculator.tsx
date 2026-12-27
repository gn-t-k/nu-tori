import { Calculator, NumberField } from "./calculator";
import { examplePerson } from "./example-person";

const activities = [
  { factor: "1.40", label: "ほぼ座って過ごす" },
  { factor: "1.55", label: "立つ・歩くことも多い" },
  { factor: "1.70", label: "よく体を動かす" },
];

export const FormulaCalculator = () => (
  <Calculator
    name="formula"
    title="自分の数字で計算する"
    invalidMessage="年齢は 18〜100 歳、身長は 120〜220 cm、体重は 30〜250 kg で入れてください。"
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
                痩せるために食べる量 <b data-intake />
              </span>
            </li>
          ))}
        </ul>
        <p data-underweight hidden>
          身長に対して体重が少なめ（BMI 18.5 未満）なので、痩せるための数字は出しません。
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
