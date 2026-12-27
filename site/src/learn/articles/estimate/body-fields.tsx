import { NumberField } from "./calculator";
import { examplePerson } from "./example-person";

export const SexField = () => (
  <label>
    性別
    <select data-field="sex">
      <option value="male">男性</option>
      <option value="female">女性</option>
    </select>
  </label>
);

export const HeightField = () => (
  <NumberField
    name="height"
    label="身長"
    unit="cm"
    example={`${examplePerson.heightCentimeters}`}
  />
);
