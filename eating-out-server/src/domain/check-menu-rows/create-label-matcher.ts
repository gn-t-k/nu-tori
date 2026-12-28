import type { IndexedLine } from "./index-lines";
import { toLabel, toLabelParts } from "./to-label";

type Labeled = Pick<IndexedLine, "label">;

export type LabelMatcher = { isOnLine: (text: string, line: Labeled) => boolean };

export const createLabelMatcher = (texts: readonly string[]): LabelMatcher => {
  const labels = [...new Set(texts.map(toLabel))].filter((label) => label !== "");
  const longerLabels = new Map(
    labels.map((label) => [
      label,
      labels.filter((other) => other !== label && other.includes(label)),
    ]),
  );
  return {
    isOnLine: (text, line) =>
      toLabelParts(text).every((part) => line.label.includes(part)) &&
      !(longerLabels.get(toLabel(text)) ?? []).some((longer) => line.label.includes(longer)),
  };
};
