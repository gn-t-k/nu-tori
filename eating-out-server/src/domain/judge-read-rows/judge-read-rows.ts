import {
  checkMenuRows,
  checkPageRows,
  type JudgedRow,
  type MenuCheck,
  type RejectedRow,
  type RowRejectionReason,
} from "../check-menu-rows";
import type { MenuRow, NonEmpty } from "../menu-row";
import type { SourceLine } from "../to-source-lines";

// isRefused は、読んだ行があるのに、表の全部を入れないこと。書き直させても変わらないものは、書き直せる行に入れない
export type PageJudgement = {
  rows: MenuRow[];
  rejectedRows: (JudgedRow & { reason: RowRejectionReason })[];
  missingLines: string[];
  isRefused: boolean;
  canBeRewritten: boolean;
};

export const judgeReadRows = (
  rows: NonEmpty<MenuRow>,
  page: { title: string; lines: readonly SourceLine[] },
  now: Date,
): PageJudgement => {
  const { checkedRows, check } = checkTable(rows, page.lines, now);
  const judged = attachReasons(checkedRows, check.rejectedRows);
  if (check.result === "accepted" || check.rejection.reason === "too_many_partly_read_rows") {
    const missingLines = check.unreadLines.flatMap(({ text, isPartlyRead }) =>
      isPartlyRead ? [text] : [],
    );
    return {
      ...split(judged),
      missingLines,
      isRefused: false,
      canBeRewritten: missingLines.length > 0,
    };
  }
  const { reason } = check.rejection;
  if (reason === "energy_mismatch") return refusedForGood;
  if (isPageOfOneItem(rows) || isMostlyUnplaced(check.rejectedRows, rows)) {
    const divided = split(
      checkPageRows(rows, page).map(({ row, reason: found }, index) => ({
        row,
        reason: found ?? (judged[index]?.reason === "size_omitted" ? "size_omitted" : undefined),
      })),
    );
    return {
      ...divided,
      missingLines: [],
      isRefused: divided.rows.length === 0,
      canBeRewritten: divided.rejectedRows.length > 0,
    };
  }
  if (reason === "outdated") return refusedForGood;
  return {
    ...split(judged),
    missingLines: check.unreadLines.map(({ text }) => text),
    isRefused: true,
    canBeRewritten: true,
  };
};

const refusedForGood: PageJudgement = {
  rows: [],
  rejectedRows: [],
  missingLines: [],
  isRefused: true,
  canBeRewritten: false,
};

// 区分は値でなく、無くても使えるので、合わない区分は空にする
const checkTable = (
  rows: NonEmpty<MenuRow>,
  lines: readonly SourceLine[],
  now: Date,
): { checkedRows: readonly MenuRow[]; check: MenuCheck } => {
  const check = checkMenuRows(rows, lines, now);
  const wrongSections = new Set(
    check.rejectedRows.filter(({ reason }) => reasonsOfSection.has(reason)).map(toKey),
  );
  if (wrongSections.size === 0) return { checkedRows: rows, check };
  const clearSection = (row: MenuRow): MenuRow =>
    wrongSections.has(toKey(row)) ? { ...row, section: null } : row;
  const [first, ...rest] = rows;
  const cleared: NonEmpty<MenuRow> = [clearSection(first), ...rest.map(clearSection)];
  const checkedAgain = checkTable(cleared, lines, now);
  return check.result === "accepted" && checkedAgain.check.result === "rejected"
    ? { checkedRows: rows, check }
    : checkedAgain;
};

const attachReasons = (
  rows: readonly MenuRow[],
  rejectedRows: readonly RejectedRow[],
): JudgedRow[] => {
  const reasons = new Map(rejectedRows.map((rejected) => [toKey(rejected), rejected.reason]));
  return rows.map((row) => ({ row, reason: reasons.get(toKey(row)) }));
};

const split = (judged: readonly JudgedRow[]): Pick<PageJudgement, "rows" | "rejectedRows"> => ({
  rows: judged.flatMap(({ row, reason }) => (reason === undefined ? [row] : [])),
  rejectedRows: judged.flatMap(({ row, reason }) =>
    reason === undefined ? [] : [{ row, reason }],
  ),
});

const toKey = ({ name, size }: Pick<MenuRow, "name" | "size">): string =>
  JSON.stringify([name, size]);

const isPageOfOneItem = (rows: readonly MenuRow[]): boolean =>
  new Set(rows.map(({ name }) => name)).size === 1;

const isMostlyUnplaced = (
  rejectedRows: readonly RejectedRow[],
  rows: readonly MenuRow[],
): boolean =>
  rejectedRows.filter(({ reason }) => reasonsOfUnplaced.has(reason)).length > rows.length / 2;

const reasonsOfUnplaced: ReadonlySet<RowRejectionReason> = new Set([
  "numbers_not_on_line",
  "name_not_on_line",
]);
const reasonsOfSection: ReadonlySet<RowRejectionReason> = new Set([
  "section_not_in_table",
  "section_of_another_row",
]);
