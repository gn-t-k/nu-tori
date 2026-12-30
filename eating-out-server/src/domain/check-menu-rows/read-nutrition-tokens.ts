import { normalizeName } from "../normalize-name";
import {
  isNutrientName,
  isOnlyNutrientName,
  removeNutrientNames,
  removeUnitAtEnd,
  spellOutNutrient,
} from "./heading-words";
import { isDash, withoutDigitSeparators } from "./index-lines";
import { isSentence } from "./is-sentence";

// undefined は、品名の欄や幅のある値のように、栄養の名前や値としては読めないが、並びの1つに数えるもの
export type NutritionToken =
  | { kind: "name"; name: string | undefined }
  | { kind: "amount"; amount: Amount | undefined }
  | { kind: "break" };

export type Amount = { value: number; unit: string };

export const readNutritionTokens = (cells: readonly { text: string }[]): NutritionToken[][] => {
  const written = cells.map(({ text }) => readText(text));
  const hasName = written.some((tokens) => tokens.some(isKind("name")));
  const hasAmount = written.some((tokens) => tokens.length === 1 && tokens.some(isKind("amount")));
  const hasBothInCell = written.some(
    (tokens) => tokens.some(isKind("name")) && tokens.some(isKind("amount")),
  );
  if (cells.length === 1 || hasBothInCell || hasName === hasAmount) return written;
  const unread: NutritionToken = hasName
    ? { kind: "name", name: undefined }
    : { kind: "amount", amount: undefined };
  return written.map((tokens) =>
    tokens.length === 1 && tokens.some(isKind(unread.kind)) ? tokens : [unread],
  );
};

const isKind =
  (kind: NutritionToken["kind"]) =>
  (token: NutritionToken): boolean =>
    token.kind === kind;

const readText = (text: string): NutritionToken[] => {
  if (isSentence(text)) return [{ kind: "break" }];
  const written = withoutDigitSeparators(text);
  const numbers = [...written.matchAll(writtenNumber)];
  const ends = numbers.map((number) => number.index + number[0].length);
  return [
    ...numbers.flatMap((number, index) => [
      ...readNames(written.slice(ends[index - 1] ?? 0, number.index)),
      readNumber(number),
    ]),
    ...readNames(written.slice(ends.at(-1) ?? 0)),
  ];
};

const readNumber = ({ groups = {} }: RegExpExecArray): NutritionToken => {
  const { price, value, unit = "" } = groups;
  if (price !== undefined) return { kind: "break" };
  return {
    kind: "amount",
    amount:
      value === undefined ? undefined : { value: Number(value), unit: unit.trim().toLowerCase() },
  };
};

const numberPattern = String.raw`(?<![\p{Script=Latin}\d.\-−])\d+(?:\.\d+)?`;
const unitPattern = String.raw`\s*(?:kcal|kj|m?g|μg|ml|%)`;
const upperEndPattern = String.raw`\s*\d+(?:\.\d+)?(?:${unitPattern})?`;
const writtenNumber = new RegExp(
  [
    String.raw`(?<price>[¥\\]\s*\d+(?:\.\d+)?|${numberPattern}\s*円)`,
    String.raw`${numberPattern}(?:${unitPattern})?\s*(?:[~〜](?:${upperEndPattern})?|[-−–]${upperEndPattern}|以上|以下|未満|前後)`,
    String.raw`(?<value>${numberPattern})(?:(?<unit>${unitPattern})(?![a-z\d]|\s*(?:あたり|当|中|につき|入))|(?!\s*[\p{L}%]|[\d.]))`,
  ].join("|"),
  "giu",
);

const readNames = (text: string): NutritionToken[] => {
  const words = text.split(wordSeparators).filter((word) => word !== "");
  if (isName(text) && words.filter((word) => isName(removeUnitAtEnd(word))).length <= 1) {
    return [{ kind: "name", name: toName(text) }];
  }
  return words.flatMap((word): NutritionToken[] => {
    if (isDash({ text: word })) return [{ kind: "amount", amount: undefined }];
    if (isName(word)) return [{ kind: "name", name: toName(word) }];
    return removeNutrientNames(word) === "" ? [] : [{ kind: "break" }];
  });
};

const wordSeparators = /[\s/・、,:|()[\]【】]+/u;

const isName = (text: string): boolean =>
  isNutrientName(toName(text)) && isOnlyNutrientName(removeUnitAtEnd(toName(text)));

const toName = (text: string): string => spellOutNutrient(normalizeName(text));
