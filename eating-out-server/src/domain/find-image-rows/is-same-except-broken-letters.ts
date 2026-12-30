import { isBrokenLetter, listBrokenLetters } from "../list-broken-letters";

export const isReadable = (text: string): boolean => listBrokenLetters(text).length === 0;

export const isSameExceptBrokenLetters = (one: string, other: string): boolean => {
  const [letters, otherLetters] = [Array.from(one), Array.from(other)];
  return (
    letters.length === otherLetters.length &&
    letters.every((letter, index) => {
      const otherLetter = otherLetters[index] ?? "";
      return letter === otherLetter || isBrokenLetter(letter) || isBrokenLetter(otherLetter);
    })
  );
};
