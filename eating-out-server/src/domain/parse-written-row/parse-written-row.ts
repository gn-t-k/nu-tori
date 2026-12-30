import type { MenuRow } from "../menu-row";

// isTakeoutOnly は、画像で読んだ行にだけある。
// 値は、AI がページから書き写した文字。空は、公表が無いこと
export type WrittenRow = { page: number; isTakeoutOnly?: boolean | undefined } & Record<
  "section" | "name" | "size" | "kcal" | "protein" | "fat" | "carbohydrate" | "salt",
  string
>;

export type NumberedRow = { page: number; row: MenuRow; isTakeoutOnly: boolean };

export const parseWrittenRow = (written: WrittenRow): NumberedRow | undefined => {
  const { page, name } = written;
  const kcal = parseAmount(written.kcal);
  const protein = parseAmount(written.protein);
  const fat = parseAmount(written.fat);
  const carbohydrate = parseAmount(written.carbohydrate);
  const salt = parseAmount(written.salt);
  if (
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
  return { page, row, isTakeoutOnly: written.isTakeoutOnly ?? false };
};

const toText = (text: string): string | null => (text.trim() === "" ? null : text.trim());

const parseAmount = (text: string): number | null | undefined => {
  const plain = text.normalize("NFKC").trim();
  if (plain === "") return null;
  return amount.test(plain) ? Number(plain.replaceAll(",", "")) : undefined;
};

const amount = /^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/u;
