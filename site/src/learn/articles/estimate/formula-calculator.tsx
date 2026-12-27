import { Calculator, NumberField } from "./calculator";
import { examplePerson } from "./example-person";
import { HeightField } from "./height-field";
import { SexField } from "./sex-field";

const activities = [
  { factor: "1.40", label: "ほとんど座って過ごす" },
  { factor: "1.55", label: "座り仕事が中心で、通勤や家事で立ったり歩く" },
  { factor: "1.70", label: "体を使う仕事や、毎日1時間ほど走るなどの運動" },
];

export const FormulaCalculator = () => (
  <Calculator
    name="formula"
    privacyNote="このページの計算欄に入れた数字は、保存も送信もされません。"
    title="1日の消費カロリーと食べる量を計算する"
    note="例の数字が入っています。自分の数字に書き換えると、下の結果がすぐ変わります。"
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
                痩せるために食べる量 <b data-intake />
              </span>
            </li>
          ))}
        </ul>
        <p data-underweight hidden>
          {
            "今の体格は痩せ気味（BMI 18.5 未満）にあたるため、痩せるために食べる量は表示していません。"
          }
        </p>
      </>
    }
  >
    <SexField />
    <NumberField name="age" label="年齢" unit="歳" example={`${examplePerson.ageYears}`} />
    <HeightField />
    <NumberField
      name="weight"
      label="体重"
      unit="kg"
      example={`${examplePerson.startingWeightKg}`}
    />
  </Calculator>
);
