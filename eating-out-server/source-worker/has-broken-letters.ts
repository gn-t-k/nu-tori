import type { SourceLine } from "../src/domain/to-source-lines";
import { listBrokenLetters } from "../src/domain/list-broken-letters";

// 見た目は正しくても、文字と字の形の対応が壊れた PDF からは、「チーズ」が「ȁーズ」のように取り出される
export const hasBrokenLetters = (lines: readonly SourceLine[]): boolean => {
  const written = lines.map(({ text }) => text).join("");
  const letterCount = written.match(/[\p{L}\uFFFD]/gu)?.length ?? 0;
  return (
    letterCount >= minimumLetters &&
    listBrokenLetters(written).length > letterCount * maximumBrokenShare
  );
};

// 紙を写しただけの PDF から取り出せるわずかな文字は、壊れていても、値を照らす元にならない
const minimumLetters = 50;
const maximumBrokenShare = 0.01;
