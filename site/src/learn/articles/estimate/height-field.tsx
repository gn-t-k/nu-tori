import { NumberField } from "./calculator";
import { examplePerson } from "./example-person";

export const HeightField = () => (
  <NumberField
    name="height"
    label="身長"
    unit="cm"
    example={`${examplePerson.heightCentimeters}`}
  />
);
