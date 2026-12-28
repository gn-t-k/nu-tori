import type { MenuRow, NonEmpty } from "../../menu-row";
import type { SourceCell, SourcePage } from "../../source-page";

export type SampleTable = { rows: NonEmpty<MenuRow>; pages: SourcePage[] };

export const createSampleTable = (columns: "energy" | "all"): SampleTable => {
  const rows = createRows(columns);
  const headings = ["品名", "大きさ", "熱量(kcal)", "たんぱく質", "脂質", "炭水化物", "食塩相当量"];
  const nameCellsCenteredOnSizes = [...Map.groupBy(rows.entries(), ([, { name }]) => name)].map(
    ([name, sizes]) => {
      const lineNumbers = sizes.map(([index]) => index);
      return cell(name, 0, (Math.min(...lineNumbers) + Math.max(...lineNumbers)) / 2);
    },
  );
  const lineCells = [...rows.entries()].flatMap(([index, row]) =>
    [row.size, row.kcal, row.protein, row.fat, row.carbohydrate, row.salt].flatMap(
      (value, column) => (value === null ? [] : [cell(String(value), column + 1, index)]),
    ),
  );
  const headingCells = headings
    .map((heading, column) => cell(heading, column, -2))
    .filter((_, column) => columns === "all" || ![3, 4, 5].includes(column));
  return { rows, pages: [{ cells: [...headingCells, ...nameCellsCenteredOnSizes, ...lineCells] }] };
};

export const cell = (text: string, column: number, line: number): SourceCell => ({
  text,
  x: column * 100,
  y: 100 + line * 12,
  width: 60,
  height: 8,
});

const createRows = (columns: "energy" | "all"): NonEmpty<MenuRow> => {
  const [first, ...rest] = names.flatMap((name, item) =>
    sizes.slice(0, (item % 3) + 1).map((size, position): MenuRow => {
      const protein = 11.2 + item * 1.3 + position * 4.1;
      const fat = 9.4 + item * 0.7 + position * 3.3;
      const carbohydrate = 61.5 + item * 2.9 + position * 17.6;
      return {
        section: null,
        name,
        size: item % 3 === 0 ? null : size,
        kcal: Math.round(protein * 4 + fat * 9 + carbohydrate * 4),
        ...(columns === "all"
          ? {
              protein: roundToTenth(protein),
              fat: roundToTenth(fat),
              carbohydrate: roundToTenth(carbohydrate),
            }
          : { protein: null, fat: null, carbohydrate: null }),
        salt: roundToTenth(1.6 + item * 0.2 + position * 0.4),
        others: [],
      };
    }),
  );
  if (first === undefined) throw new Error("見本の品が無い");
  return [first, ...rest];
};

const roundToTenth = (amount: number): number => Math.round(amount * 10) / 10;

const names = [
  "見本丼",
  "ねぎ見本丼",
  "チーズ見本丼",
  "見本カレー",
  "とろろ見本そば",
  "見本うどん",
  "から揚げ定食",
  "見本ラーメン",
  "見本とん汁",
  "焼き見本定食",
  "見本サラダ",
  "見本アイス",
];
const sizes = ["並盛", "大盛", "特盛"];
