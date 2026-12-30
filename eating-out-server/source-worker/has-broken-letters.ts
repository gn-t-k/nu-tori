import type { SourceLine } from "../src/domain/to-source-lines";

// 見た目は正しくても、文字と字の形の対応が壊れた PDF からは、「チーズ」が「ȁーズ」のように取り出される
export const hasBrokenLetters = (lines: readonly SourceLine[]): boolean => {
  const letters =
    lines
      .map(({ text }) => text)
      .join("")
      .match(/[\p{L}\uFFFD]/gu) ?? [];
  const broken = letters.filter((letter) => !usualLetter.test(letter));
  return letters.length >= minimumLetters && broken.length > letters.length * maximumBrokenShare;
};

const usualLetter =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Greek}\p{Script=Hangul}\p{ASCII}\u00A0-\u017F\u3000-\u30FF\uFF00-\uFFEF]/u;
// 紙を写しただけの PDF から取り出せるわずかな文字は、壊れていても、値を照らす元にならない
const minimumLetters = 50;
const maximumBrokenShare = 0.01;
