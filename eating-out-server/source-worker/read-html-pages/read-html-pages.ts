import { R } from "@praha/byethrow";
import { type ChildNode, type Element, isTag, isText } from "domhandler";
import { DomUtils, parseDocument } from "htmlparser2";
import type { SourceCell, SourcePage } from "../../src/domain/source-page";

export const readHtmlPages = (html: string): R.Result<SourcePage[], { reason: "unreadable" }> => {
  const { children } = parseDocument(html);
  if (countSpannedCharacters(children) > maximumSpannedCharacters) {
    return R.fail({ reason: "unreadable" });
  }
  const pages: SourcePage[] = [];
  const lines: string[] = [""];
  const finishTextPage = () => {
    const cells = lines
      .splice(0, lines.length, "")
      .map(collapseSpaces)
      .filter((text) => text !== "")
      .map((text, line) => toCell(text, { column: 0, columnSpan: 1, line }));
    if (cells.length > 0) pages.push({ cells });
  };
  const visit = (node: ChildNode): void => {
    if (isText(node)) {
      lines[lines.length - 1] += node.data;
    } else if (isTag(node) && isDataTable(node)) {
      lines.push(...findTags(node, ["caption"]).map(readText), "");
      finishTextPage();
      pages.push({ cells: readTableCells(node) });
    } else if (isTag(node) && !unreadTags.has(node.name)) {
      const startNextText = () => {
        if (shiftedTextTags.has(node.name)) lines[lines.length - 1] += " ";
        else if (!inlineTags.has(node.name)) lines.push("");
      };
      startNextText();
      node.children.forEach(visit);
      startNextText();
    }
  };
  children.forEach(visit);
  finishTextPage();
  return R.succeed(pages);
};

const unreadTags = new Set(["head", "script", "style", "noscript", "template", "svg", "iframe"]);
const inlineTags = new Set(
  "a abbr b bdi em font i img label mark rp rt ruby s small span strong time u wbr".split(" "),
);

const shiftedTextTags = new Set(["sub", "sup"]);

const findTags = (parent: Element, names: readonly string[]): Element[] =>
  DomUtils.getElementsByTagName((name) => names.includes(name), parent.children);

const isDataTable = (element: Element): boolean =>
  element.name === "table" && findTags(element, ["table"]).length === 0;

const isTableCell = (node: ChildNode): node is Element =>
  isTag(node) && (node.name === "td" || node.name === "th");

type SpannedCell = { text: string; column: number; columnSpan: number; remainingLines: number };

const readTableCells = (table: Element): SourceCell[] => {
  let spanning: SpannedCell[] = [];
  let section: Element["parent"] = null;
  return findTags(table, ["tr"]).flatMap((row, line) => {
    if (row.parent !== section) spanning = [];
    section = row.parent;
    const cells = [...spanning];
    let column = 0;
    for (const element of row.children.filter(isTableCell)) {
      const columnSpan = readSpan(element, "colspan");
      column = skipOccupiedColumns(spanning, column);
      const remainingLines = readSpan(element, "rowspan");
      cells.push({ text: readText(element), column, columnSpan, remainingLines });
      column += columnSpan;
    }
    spanning = cells
      .map((cell) => ({ ...cell, remainingLines: cell.remainingLines - 1 }))
      .filter(({ remainingLines }) => remainingLines > 0);
    return cells
      .filter(({ text }) => text !== "")
      .map(({ text, ...position }) => toCell(text, { ...position, line }));
  });
};

const skipOccupiedColumns = (spanning: readonly SpannedCell[], from: number): number => {
  const occupying = spanning.find(
    ({ column, columnSpan }) => column <= from && from < column + columnSpan,
  );
  return occupying === undefined
    ? from
    : skipOccupiedColumns(spanning, occupying.column + occupying.columnSpan);
};

const untilRowGroupEnd = Infinity;

const readSpan = (element: Element, name: "colspan" | "rowspan"): number => {
  const span = Number.parseInt(element.attribs[name] ?? "1", 10);
  if (name === "rowspan" && span === 0) return untilRowGroupEnd;
  return span > 0 ? span : 1;
};

const countSpannedCharacters = (nodes: ChildNode[]): number =>
  DomUtils.getElementsByTagName("table", nodes)
    .filter(isDataTable)
    .flatMap((table) =>
      findTags(table, ["tr"]).map((row, line, { length }) => ({
        row,
        linesBelow: length - line - 1,
      })),
    )
    .flatMap(({ row, linesBelow }) =>
      row.children
        .filter(isTableCell)
        .map((cell) => ({ cell, copies: Math.min(readSpan(cell, "rowspan") - 1, linesBelow) })),
    )
    .reduce(
      (total, { cell, copies }) =>
        copies === 0 ? total : total + copies * (readText(cell).length + charactersPerCell),
      0,
    );

const maximumSpannedCharacters = 2_000_000;
const charactersPerCell = 20;

const readText = (element: Element): string =>
  collapseSpaces(element.children.map(readNode).join(""));

const readNode = (node: ChildNode): string => {
  if (isText(node)) return node.data;
  if (!isTag(node) || unreadTags.has(node.name)) return "";
  const text = node.children.map(readNode).join("");
  return inlineTags.has(node.name) ? text : ` ${text} `;
};

const collapseSpaces = (text: string): string => text.replaceAll(/\s+/gu, " ").trim();

const toCell = (
  text: string,
  { column, columnSpan, line }: { column: number; columnSpan: number; line: number },
): SourceCell => ({
  text,
  x: column * columnPitch,
  y: line,
  width: columnSpan * columnPitch - gapBetweenColumns,
  height: 1,
});

const columnPitch = 2;
const gapBetweenColumns = 1;
