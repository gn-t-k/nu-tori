import { normalizeName } from "../normalize-name";
import { normalizeUnits } from "../normalize-units";

export const toLabel = (text: string): string =>
  normalizeName(normalizeUnits(text))
    .replaceAll("グラム", "g")
    .replaceAll(/[・®×〜~()[\]【】〈〉<>]/gu, "");

export const toLabelParts = (text: string): string[] =>
  normalizeUnits(text)
    .split(/[()[\]【】]/u)
    .map(toLabel)
    .filter((part) => part !== "");
