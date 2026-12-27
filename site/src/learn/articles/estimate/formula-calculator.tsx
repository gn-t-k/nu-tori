import { Calculator, NumberField } from "./calculator";
import { examplePerson } from "./example-person";

const activities = [
  { factor: "1.40", label: "ほとんど座って過ごす" },
  { factor: "1.55", label: "座る仕事が中心で、通勤や家事で立ったり歩く" },
  { factor: "1.70", label: "建設など体を使う仕事か、毎日1時間ほど運動する" },
];

export const FormulaCalculator = () => (
  <Calculator
    name="formula"
    title="1日の消費カロリーと食べる量を計算"
    note="例の数字が入っています。自分の数字に書き換えて使えます。"
    privacyNote="入れた数字は保存も送信もしません"
    incompleteMessage="年齢・身長・体重をすべて入れると、ここに目安が出ます。"
    invalidMessage="年齢は 18〜100 歳、身長は 120〜220 cm、体重は 30〜250 kg の範囲で入れてください。"
    answer={
      <>
        {"1日の消費カロリーの目安（ふだんの生活に近いものを見る）"}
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
          {
            "身長と体重から見る体格の目安（BMI）が 18.5 未満で痩せ気味にあたるため、「痩せるために食べる量」は表示していません。この計算でのダイエットは控えてください。"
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
