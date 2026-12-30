import { isPlainText } from "../is-plain-text";
import { maximumNameLength, maximumNutrientLength, maximumSizeLength } from "../menu";
import type { MenuRow } from "../menu-row";
import { toLabel } from "./to-label";

export const isRowOfReadableText = ({ section, name, size, others }: MenuRow): boolean =>
  isReadableText(name, maximumNameLength) &&
  (section === null || isReadableText(section, maximumNameLength)) &&
  (size === null || isReadableText(size, maximumSizeLength)) &&
  others.every(({ nutrient }) => isReadableText(nutrient, maximumNutrientLength));

const isReadableText = (text: string, maximumLength: number): boolean =>
  isPlainText(text, maximumLength) && toLabel(text) !== "";
