import { listBrokenLetters } from "../list-broken-letters";

const placeholder = "\uFFFD";

// 壊れた字には、正規化すると普通の字や2文字に変わるものがある
export const maskBrokenLetters = (text: string): string =>
  Array.from(text.normalize("NFC"))
    .map((letter) =>
      neverUsed.test(letter) || listBrokenLetters(letter).length > 0 ? placeholder : letter,
    )
    .join("");

const neverUsed = /[\p{Co}\p{M}□〓]/u;

export const isReadable = (text: string): boolean => !maskBrokenLetters(text).includes(placeholder);

// 読める字が半分以下しか一致しない名前は、どの品にも当てはまりうるので、同じとみない
export const isSameExceptBrokenLetters = (masked: string, otherMasked: string): boolean => {
  if (masked === otherMasked) return true;
  const [letters, otherLetters] = [Array.from(masked), Array.from(otherMasked)];
  if (letters.length !== otherLetters.length) return false;
  const readable = letters.filter(
    (letter, index) => letter !== placeholder && otherLetters[index] !== placeholder,
  );
  return (
    readable.length * 2 > letters.length &&
    letters.every(
      (letter, index) =>
        letter === otherLetters[index] ||
        letter === placeholder ||
        otherLetters[index] === placeholder,
    )
  );
};
