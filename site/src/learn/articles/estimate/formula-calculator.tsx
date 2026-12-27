import { Calculator, NumberField } from "./calculator";

export const FormulaCalculator = () => (
  <Calculator
    name="formula"
    title="自分の数字で計算する"
    answerLabel="1日の消費カロリーの目安"
    invalidMessage="年齢は 18〜100 歳、身長は 120〜220 cm、体重は 30〜250 kg で入れてください。"
  >
    <label>
      性別
      <select data-field="sex">
        <option value="male">男性</option>
        <option value="female">女性</option>
      </select>
    </label>
    <NumberField name="age" label="年齢" unit="歳" />
    <NumberField name="height" label="身長" unit="cm" />
    <NumberField name="weight" label="体重" unit="kg" />
    <label>
      動きの多さ
      <select data-field="activity">
        <option value="1.4-1.69">座りがち・軽く動く</option>
        <option value="1.7-1.99">活動的</option>
      </select>
    </label>
  </Calculator>
);
