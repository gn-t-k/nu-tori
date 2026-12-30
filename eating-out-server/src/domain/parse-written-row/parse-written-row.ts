import type { MenuRow } from "../menu-row";

// 値は、AI がページから書き写した文字。空は、公表が無いこと
export type WrittenRow = { page: number } & Record<
  "section" | "name" | "size" | "kcal" | "protein" | "fat" | "carbohydrate" | "salt",
  string
>;

export type NumberedRow = { page: number; row: MenuRow };

export const parseWrittenRow = (written: WrittenRow): NumberedRow | undefined => {
  const { page, name } = written;
  const kcal = parseAmount(written.kcal);
  const protein = parseAmount(written.protein);
  const fat = parseAmount(written.fat);
  const carbohydrate = parseAmount(written.carbohydrate);
  const salt = parseAmount(written.salt);
  if (
    name.includes(dittoMark) ||
    kcal === undefined ||
    kcal === null ||
    protein === undefined ||
    fat === undefined ||
    carbohydrate === undefined ||
    salt === undefined
  ) {
    return undefined;
  }
  const row = {
    section: toText(written.section),
    name: name.trim(),
    size: toText(written.size),
    kcal,
    protein,
    fat,
    carbohydrate,
    salt,
    others: [],
  };
  return { page, row };
};

// 上の行を見ないと何の品か分からない名前なので、その行だけを品として返せない
const dittoMark = "〃";

const toText = (text: string): string | null => (text.trim() === "" ? null : text.trim());

const parseAmount = (text: string): number | null | undefined => {
  const plain = text.normalize("NFKC").trim();
  if (plain === "") return null;
  return amount.test(plain) ? Number(plain.replaceAll(",", "")) : undefined;
};

const amount = /^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/u;
