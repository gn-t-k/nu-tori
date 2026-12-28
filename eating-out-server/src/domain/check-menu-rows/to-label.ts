import { normalizeName } from "../normalize-name";

export const toLabel = (text: string): string =>
  normalizeName(text).replaceAll(/[・®×〜~()[\]【】〈〉<>]/gu, "");

export const toLabelParts = (text: string): string[] =>
  text
    .normalize("NFKC")
    .split(/[()[\]【】]/u)
    .map(toLabel)
    .filter((part) => part !== "");
