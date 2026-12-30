import type { MenuRow } from "../menu-row";
import { normalizeUnits } from "../normalize-units";
import type { SourceLine } from "../to-source-lines";
import { isNotePer100, isPer100, normalizePortion } from "./create-portion-reader";
import { compareEnergy } from "./compare-energy";
import {
  findItemHeadings,
  isSizeWritten,
  type ItemHeadings,
  moveNamesToTitle,
  type PageCell,
  toPageCell,
} from "./find-item-headings";
import { basicNutrients, type Nutrient, toHeadingWords } from "./heading-words";
import { readNumbers } from "./index-lines";
import { isRowOfReadableText } from "./is-row-of-readable-text";
import {
  type NamedAmount,
  type NutritionBlock,
  readNutritionBlocks,
} from "./read-nutrition-blocks";
import { readNutritionTokens } from "./read-nutrition-tokens";
import type { JudgedRow, RowRejectionReason } from "./row-rejection-reason";
import { toLabel } from "./to-label";

// 1品ごとのページのように、栄養の名前と値が並ぶページを見て、書かれていない区分は空にする。列の位置で読む表は checkMenuRows で見る
export const checkPageRows = (
  rows: readonly MenuRow[],
  { title, lines }: { title: string; lines: readonly SourceLine[] },
): JudgedRow[] => {
  const page = readPage(rows, [[{ text: title }], ...lines.map(({ cells }) => cells)]);
  const judged = rows.map((written) => {
    const row = clearUnwrittenSection(written, page);
    return { row, ...findOwnBlock(row, page) };
  });
  return judged.map(({ row, block, reason }) => {
    const isSharedWithAnotherSize = judged.some(
      (other) =>
        block !== undefined &&
        other.block === block &&
        other.row.name === row.name &&
        row.size !== null &&
        other.row.size !== null &&
        other.row.size !== row.size,
    );
    return { row, reason: isSharedWithAnotherSize ? "size_not_on_line" : reason };
  });
};

const clearUnwrittenSection = (row: MenuRow, { cells }: Page): MenuRow => {
  const section = toLabel(row.section ?? "");
  return cells.some(({ label }) => label.includes(section)) ? row : { ...row, section: null };
};

type Page = {
  cells: readonly PageCell[];
  headings: ItemHeadings;
  blocks: readonly PlacedBlock[];
  numbers: ReadonlySet<number>;
};

// 大きさの無い品の値になるのは、品名が firstNameAfter より後ろにあるときだけ
type PlacedBlock = NutritionBlock & {
  previousEnd: number;
  firstNameAfter: number;
  isPer100: boolean;
  isNamedInCell: boolean;
};

const readPage = (
  rows: readonly MenuRow[],
  lines: readonly (readonly { text: string }[])[],
): Page => {
  const cells = lines.flatMap((line) => line.map(({ text }) => toPageCell(text)));
  const headings = findItemHeadings(rows, cells);
  let start = 0;
  const placedLines = lines.map((line) => {
    const placed = { start, cells: line };
    start += line.length;
    return placed;
  });
  const blocks = placeBlocks(
    readNutritionBlocks(
      placedLines,
      [...headings.names, ...headings.sizes].map(({ position }) => position),
    ),
    cells,
  );
  return {
    cells,
    headings: moveNamesToTitle(headings, cells[0], blocks),
    blocks,
    numbers: new Set(cells.flatMap(({ text }) => readNumbers(text))),
  };
};

const placeBlocks = (
  blocks: readonly NutritionBlock[],
  cells: readonly PageCell[],
): PlacedBlock[] => {
  const placed = blocks.map((block, index) => {
    const previousEnd = blocks[index - 1]?.end ?? -1;
    return {
      ...block,
      previousEnd,
      isPer100:
        cells.slice(previousEnd + 1, block.end + 1).some(({ text }) => isPer100(text)) ||
        cells.slice(block.end + 1, blocks[index + 1]?.start).some(({ text }) => isNotePer100(text)),
      isNamedInCell: isNamedInCell(cells[block.start]),
    };
  });
  return placed.map((block, index) => ({
    ...block,
    firstNameAfter:
      placed
        .slice(0, index)
        .findLast((other) => !other.isPer100 && (!other.isNamedInCell || block.isNamedInCell))
        ?.end ?? -1,
  }));
};

// 「・見本ソース 33kcal」のように、選べるものの値を1行ずつ並べた欄
const isNamedInCell = (cell: PageCell | undefined): boolean =>
  cell !== undefined &&
  !cell.text.includes("あたり") &&
  readNutritionTokens([cell])[0]?.[0]?.kind === "break";

type Finding =
  | { block: NutritionBlock; reason: undefined }
  | { block: undefined; reason: RowRejectionReason };

const reject = (reason: RowRejectionReason): Finding => ({ block: undefined, reason });

const findOwnBlock = (row: MenuRow, page: Page): Finding => {
  if (!isRowOfReadableText(row)) return reject("unsafe_text");
  if (!page.headings.names.some(({ name }) => name === row.name)) return reject("name_not_on_line");
  const amounts = listAmounts(row);
  const unlabeled = amounts.find(
    (amount) => !page.blocks.some((block) => block.amounts.some(amount.isWrittenAs)),
  );
  if (unlabeled !== undefined) {
    return reject(page.numbers.has(unlabeled.value) ? unlabeled.reason : "numbers_not_on_line");
  }
  const findings = page.blocks
    .filter((block) => amounts.every(({ isWrittenAs }) => block.amounts.some(isWrittenAs)))
    .map((block): Finding => {
      const reason = findBlockProblem(row, block, page);
      return reason === undefined ? { block, reason } : reject(reason);
    });
  const accepted = findings.find(({ reason }) => reason === undefined);
  if (accepted !== undefined && compareEnergy(row)?.isMisread === true) {
    return reject("energy_mismatch");
  }
  return accepted ?? findings[0] ?? reject("line_of_another_item");
};

type RowAmount = {
  value: number;
  reason: RowRejectionReason;
  isWrittenAs: (written: NamedAmount) => boolean;
};

const listAmounts = (row: MenuRow): RowAmount[] => [
  ...basicNutrients.flatMap((nutrient) => {
    const value = row[nutrient];
    return value === null
      ? []
      : [
          {
            value,
            reason: reasonOfUnlabeled[nutrient],
            isWrittenAs: (written: NamedAmount) =>
              written.nutrient === nutrient && written.value === value,
          },
        ];
  }),
  ...row.others.map(({ nutrient, amount, unit }): RowAmount => {
    const words = toHeadingWords(
      nutrient,
      row.others.map((other) => other.nutrient),
    );
    return {
      value: amount,
      reason: "nutrient_not_labeled",
      isWrittenAs: (written) =>
        words.isOwn(written.name) &&
        written.value === amount &&
        ["", normalizeUnits(unit).toLowerCase()].includes(written.unit),
    };
  }),
];

const reasonOfUnlabeled = {
  kcal: "energy_not_labeled",
  protein: "protein_not_labeled",
  fat: "fat_not_labeled",
  carbohydrate: "carbohydrate_not_labeled",
  salt: "salt_not_labeled",
} as const satisfies Record<Nutrient, RowRejectionReason>;

const findBlockProblem = (
  { name, size }: MenuRow,
  block: PlacedBlock,
  { cells, headings }: Page,
): RowRejectionReason | undefined => {
  const nameAt = headings.names.findLast(
    (heading) => heading.name === name && heading.position <= block.end,
  )?.position;
  if (nameAt === undefined) return "line_of_another_item";
  const isBefore = (from: number) => (heading: { position: number }) =>
    from < heading.position && heading.position < block.start;
  if (headings.names.filter(isBefore(nameAt)).some((other) => other.name !== name)) {
    return "line_of_another_item";
  }
  if (size === null && nameAt <= block.firstNameAfter) return "line_of_another_item";
  const sizeFrom = Math.max(nameAt, block.previousEnd + 1);
  if (
    size !== null &&
    !isSizeWritten(size, { nameCell: cells[nameAt], cells: cells.slice(sizeFrom, block.end + 1) })
  ) {
    return "size_not_on_line";
  }
  const hasAnotherSize = headings.sizes
    .filter(isBefore(sizeFrom - 1))
    .some(
      (other) =>
        other.name === name &&
        other.size !== size &&
        !headings.sizes.some(
          (own) => own.name === name && own.size === size && own.position === other.position,
        ),
    );
  if (hasAnotherSize) return size === null ? "size_omitted" : "size_not_on_line";
  const isAmountOfSize = size !== null && /100(?:g|ml)/u.test(normalizePortion(size));
  return block.isPer100 && !isAmountOfSize ? "amount_per_100" : undefined;
};
