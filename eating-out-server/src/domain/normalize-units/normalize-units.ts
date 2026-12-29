export const normalizeUnits = (text: string): string =>
  text
    .replaceAll(/[㍉㌔㌘㌍]/gu, (square) => latinBySquare.get(square) ?? square)
    .normalize("NFKC");

const latinBySquare = new Map([
  ["㍉", "m"],
  ["㌔", "k"],
  ["㌘", "g"],
  ["㌍", "cal"],
]);
