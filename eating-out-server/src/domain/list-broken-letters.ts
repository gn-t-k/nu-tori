export const listBrokenLetters = (text: string): string[] =>
  (text.match(/[\p{L}\uFFFD]/gu) ?? []).filter(isBrokenLetter);

export const isBrokenLetter = (character: string): boolean =>
  /[\p{L}\uFFFD]/u.test(character) && !usualLetter.test(character);

const usualLetter =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Greek}\p{Script=Hangul}\p{ASCII}\u00A0-\u017F\u1E00-\u1EFF\u2113\u3000-\u30FF\uFF00-\uFFEF]/u;
