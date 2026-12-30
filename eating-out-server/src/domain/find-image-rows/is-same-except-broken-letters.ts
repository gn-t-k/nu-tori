import { listBrokenLetters } from "../list-broken-letters";

const placeholder = "\uFFFD";

// 壊れた字には、正規化すると普通の字や2文字に変わるものがある
export const maskBrokenLetters = (text: string): string =>
  Array.from(text.normalize("NFC"))
    .map((letter) =>
      neverUsed.test(letter) || listBrokenLetters(letter).length > 0 ? placeholder : letter,
    )
    .join("");

const neverUsed = /[\p{Co}\p{M}]/u;

export const isReadable = (text: string): boolean => !maskBrokenLetters(text).includes(placeholder);

// 読める字が半分以下の名前は、どの品にも当てはまりうる
export const isMostlyReadable = (masked: string): boolean =>
  masked.replaceAll(placeholder, "").length * 2 > masked.length;

export const isSameExceptBrokenLetters = (masked: string, otherMasked: string): boolean => {
  const [letters, otherLetters] = [Array.from(masked), Array.from(otherMasked)];
  return (
    letters.length === otherLetters.length &&
    letters.every(
      (letter, index) =>
        letter === otherLetters[index] ||
        letter === placeholder ||
        otherLetters[index] === placeholder,
    )
  );
};
