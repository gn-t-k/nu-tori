import { normalizeName } from "./normalize-name";

export const toItemKey = (name: string): string =>
  normalizeName(name.replaceAll("®", ""))
    .replaceAll(/[ぁ-ゖ]/gu, (kana) => String.fromCodePoint((kana.codePointAt(0) ?? 0) + 0x60))
    .replaceAll(/[・~〜\-‐&<>〈〉[\]【】()、。,.]/gu, "")
    .replaceAll("盛リ", "盛");
