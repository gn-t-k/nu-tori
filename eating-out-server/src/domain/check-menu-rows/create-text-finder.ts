import type { SourceCell } from "../source-page";
import type { IndexedLine } from "./index-lines";
import { overlapsHorizontally } from "./list-cells-above";
import { toLabel, toLabelParts } from "./to-label";

export const createTextFinder = (lines: readonly IndexedLine[]): ((text: string) => boolean) => {
  const labeledPages = [...Map.groupBy(lines, ({ page }) => page).values()].map((sameLines) =>
    sameLines.flatMap(({ cells }) => cells.map((cell) => ({ ...cell, label: toLabel(cell.text) }))),
  );
  const isWritten = (label: string): boolean =>
    lines.some((line) => line.label.includes(label)) ||
    labeledPages.some((cells) => isWrittenDownward(label, cells));
  const known = new Map<string, boolean>();
  return (text) =>
    toLabelParts(text).every((label) => {
      const found = known.get(label) ?? isWritten(label);
      known.set(label, found);
      return found;
    });
};

type LabeledCell = SourceCell & { label: string };

const isWrittenDownward = (label: string, cells: readonly LabeledCell[]): boolean =>
  Array.from({ length: label.length - 1 }, (_, index) => index + 1).some((length) =>
    cells.some(
      (cell) =>
        cell.label.endsWith(label.slice(0, length)) &&
        continuesBelow(cell, label.slice(length), cells),
    ),
  );

const continuesBelow = (above: LabeledCell, rest: string, cells: readonly LabeledCell[]): boolean =>
  cells
    .filter((cell) => cell.label !== "" && isJustBelow(cell, above))
    .some(
      (cell) =>
        cell.label.startsWith(rest) ||
        (rest.startsWith(cell.label) && continuesBelow(cell, rest.slice(cell.label.length), cells)),
    );

const isJustBelow = (cell: SourceCell, above: SourceCell): boolean =>
  cell.y > above.y &&
  cell.y - above.y <= above.height * maximumLinePitchInHeights &&
  overlapsHorizontally(cell, above);

const maximumLinePitchInHeights = 3;
