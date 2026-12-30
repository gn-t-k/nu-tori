import { toItemKey } from "./to-item-key";

export const toItemKeyWithoutBrackets = (name: string): string =>
  toItemKey(name.normalize("NFKC").replaceAll(/\(.*?\)|\[.*?\]|<.*?>|〈.*?〉|【.*?】/gu, ""));
