import { commonSizePattern } from "../common-size-pattern";
import { maximumNameLength, maximumSizeLength, type Menu, type MenuItem } from "../menu";
import { toItemKey } from "../to-item-key";
import { toItemKeyWithoutBrackets } from "../to-item-key-without-brackets";
import { trimMarks } from "../trim-marks";

export type MenuSearchResult =
  | { result: "matched"; match: "exact" | "name"; items: MenuItem[]; rejectedItems: number }
  | { result: "value_rejected" }
  | { result: "not_on_menu" };

export const findMenuItems = (menu: Menu, words: string): MenuSearchResult => {
  if (Array.from(words).length > maximumWordsLength) return { result: "not_on_menu" };
  const query = toItemKey(words);
  const candidates = toCandidates(menu);
  const hits =
    findLongest(candidates, query, toItemKey, pickNamedSizes) ??
    findLongest(candidates, query, toItemKeyWithoutMarks, pickNamedSizes) ??
    findLongest(candidates, query, toItemKeyWithoutMarksAndBrackets, pickNamedSizes);
  if (hits !== undefined) return toResult(hits, "exact");
  const hitsWithoutAskedSize =
    findLongest(candidates, query, toItemKey, pickAllForUnlistedSize) ??
    findLongest(candidates, query, toItemKeyWithoutMarks, pickAllForUnlistedSize) ??
    findLongest(candidates, query, toItemKeyWithoutMarksAndBrackets, pickAllForUnlistedSize);
  return hitsWithoutAskedSize === undefined
    ? { result: "not_on_menu" }
    : toResult(hitsWithoutAskedSize, "name");
};

const toItemKeyWithoutMarks = (name: string): string => toItemKey(trimMarks(name));

const toItemKeyWithoutMarksAndBrackets = (name: string): string =>
  toItemKeyWithoutBrackets(trimMarks(name));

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

const commonSizeWord = new RegExp(`^${commonSizePattern}$`, "u");

const toResult = (hits: readonly Candidate[], matchOfOne: "exact" | "name"): MenuSearchResult => {
  const items = hits.flatMap(({ item, sizes }) =>
    item === "rejected"
      ? []
      : [{ ...item, sizes: item.sizes.filter(({ size }) => sizes.includes(size)) }],
  );
  if (items.length === 0) return { result: "value_rejected" };
  const hitSizeCount = hits.reduce((count, { sizes }) => count + sizes.length, 0);
  return {
    result: "matched",
    match: hitSizeCount === 1 ? matchOfOne : "name",
    items,
    rejectedItems: countRivals(hits),
  };
};

// 落とした品のうち、残った品と大きさでも見分けられないもの。残った品が、聞かれた品とは限らない
const countRivals = (hits: readonly Candidate[]): number => {
  const keysOf = ({ sizes }: Candidate) =>
    sizes.map((size) => (size === null ? null : toItemKey(size)));
  const kept = new Set(hits.filter(({ item }) => item !== "rejected").flatMap(keysOf));
  return hits
    .filter(({ item }) => item === "rejected")
    .flatMap(keysOf)
    .filter((size) => size === null || kept.has(null) || kept.has(size)).length;
};
