import { normalizeName } from "../normalize-name";
import type { Menu, MenuItem } from "../menu";

export type MenuSearchResult =
  | { result: "matched"; match: "exact" | "name"; items: MenuItem[] }
  | { result: "value_rejected" }
  | { result: "not_on_menu" };

export const findMenuItems = (menu: Menu, words: string): MenuSearchResult => {
  if (Array.from(words).length > maximumWordsLength) return { result: "not_on_menu" };
  const query = toItemKey(words);
  const candidates = toCandidates(menu);
  const hits =
    findLongest(candidates, query, toItemKey, pickNamedSizes) ??
    findLongest(candidates, query, toItemKeyWithoutBrackets, pickNamedSizes);
  if (hits !== undefined) return toResult(hits, "exact");
  const hitsWithoutAskedSize =
    findLongest(candidates, query, toItemKey, pickAllForUnlistedSize) ??
    findLongest(candidates, query, toItemKeyWithoutBrackets, pickAllForUnlistedSize);
  return hitsWithoutAskedSize === undefined
    ? { result: "not_on_menu" }
    : toResult(hitsWithoutAskedSize, "name");
};

const maximumNameLength = 80;
const maximumSizeLength = 20;
const maximumWordsLength = maximumNameLength + maximumSizeLength;

type Candidate = { name: string; sizes: (string | null)[]; item: MenuItem | "rejected" };

type SizePicker = (
  sizes: Candidate["sizes"],
  rest: { text: string; isAfterName: boolean },
) => Candidate["sizes"];

const toCandidates = (menu: Menu): Candidate[] => [
  ...menu.items.map((item) => ({
    name: item.name,
    sizes: item.sizes.map(({ size }) => size),
    item,
  })),
  ...menu.rejectedSizes.map(({ name, size }) => ({
    name,
    sizes: [size],
    item: "rejected" as const,
  })),
];

const findLongest = (
  candidates: readonly Candidate[],
  query: string,
  toKey: (name: string) => string,
  pickSizes: SizePicker,
): Candidate[] | undefined => {
  const hits = candidates.flatMap((candidate) => {
    const key = toKey(candidate.name);
    const rest = removeName(query, key);
    if (rest === undefined) return [];
    const sizes = rest.text === "" ? candidate.sizes : pickSizes(candidate.sizes, rest);
    return sizes.length === 0 ? [] : [{ ...candidate, sizes, length: key.length }];
  });
  if (hits.length === 0) return undefined;
  const longest = Math.max(...hits.map(({ length }) => length));
  return hits.filter(({ length }) => length === longest);
};

const removeName = (query: string, name: string) => {
  if (name === "") return undefined;
  if (query.startsWith(name)) return { text: query.slice(name.length), isAfterName: true };
  if (query.endsWith(name)) return { text: query.slice(0, -name.length), isAfterName: false };
  return undefined;
};

const pickNamedSizes: SizePicker = (sizes, { text }) => {
  const asked = toSizeWord(text);
  return sizes.filter((size) => {
    if (size === null) return false;
    const key = toItemKey(size);
    return asked !== "" && (key === asked || key.replace(/盛$/u, "") === asked);
  });
};

const pickAllForUnlistedSize: SizePicker = (sizes, { text, isAfterName }) =>
  isAfterName && commonSizeWord.test(toSizeWord(text)) ? sizes : [];

const toSizeWord = (text: string): string =>
  text
    .replace(/^ノ/u, "")
    .replace(/ノ$/u, "")
    .replace(/サイズ$/u, "");

const commonSizeWord = /^(?:超?(?:特大|[特大中並小])盛?|ミニ|ハーフ|メガ|[sml]|[xl]l)$/u;

const toItemKey = (name: string): string =>
  normalizeName(name.replaceAll("®", ""))
    .replaceAll(/[ぁ-ゖ]/gu, (kana) => String.fromCodePoint((kana.codePointAt(0) ?? 0) + 0x60))
    .replaceAll(/[・~〜\-‐&<>〈〉[\]【】()、。,.]/gu, "")
    .replaceAll("盛リ", "盛");

const toItemKeyWithoutBrackets = (name: string): string =>
  toItemKey(name.normalize("NFKC").replaceAll(/\(.*?\)|\[.*?\]|<.*?>|〈.*?〉|【.*?】/gu, ""));

const toResult = (hits: readonly Candidate[], matchOfOne: "exact" | "name"): MenuSearchResult => {
  const items = hits.flatMap(({ item, sizes }) =>
    item === "rejected"
      ? []
      : [{ ...item, sizes: item.sizes.filter(({ size }) => sizes.includes(size)) }],
  );
  if (items.length === 0) return { result: "value_rejected" };
  const hitSizeCount = hits.reduce((count, { sizes }) => count + sizes.length, 0);
  return { result: "matched", match: hitSizeCount === 1 ? matchOfOne : "name", items };
};
