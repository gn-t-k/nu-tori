import { toMaterial } from "../to-material";

export type ReadingChunk = { pages: number[]; text: string };

type TextPage = { page: number; title: string; lines: readonly string[] };

export const composeReadingChunks = (pages: readonly TextPage[]): ReadingChunk[] => {
  const chunks: ReadingChunk[] = [];
  for (const { page, text } of dropSharedLines(pages).flatMap(splitPage)) {
    const last = chunks.at(-1);
    if (last !== undefined && last.text.length + text.length <= maximumCharacters) {
      last.text += `\n${text}`;
      if (!last.pages.includes(page)) last.pages.push(page);
    } else {
      chunks.push({ pages: [page], text });
    }
  }
  return chunks;
};

// 多くのページに同じ形で出る行は、サイトの枠とみる。栄養の名前だけの行は、値の行と組になるので残す
const dropSharedLines = (pages: readonly TextPage[]): readonly TextPage[] => {
  if (pages.length < minimumPagesToCompare) return pages;
  const counts = new Map<string, number>();
  for (const line of pages.flatMap(({ lines }) => [...new Set(lines)])) {
    counts.set(line, (counts.get(line) ?? 0) + 1);
  }
  return pages.map((page) => ({
    ...page,
    lines: page.lines.filter(
      (line) => (counts.get(line) ?? 0) <= pages.length / 2 || nutrientName.test(line),
    ),
  }));
};

const splitPage = ({ page, title, lines }: TextPage): { page: number; text: string }[] => {
  const parts: { start: number; lines: string[]; length: number }[] = [];
  for (const [index, line] of lines.entries()) {
    const last = parts.at(-1);
    const written = line.slice(0, maximumCharactersOfLine);
    if (
      last === undefined ||
      last.lines.length === maximumLines ||
      last.length + written.length > maximumCharactersOfPart
    ) {
      parts.push({ start: index, lines: [written], length: written.length });
    } else {
      last.lines.push(written);
      last.length += written.length + 1;
    }
  }
  return parts.map((part) => ({
    page,
    text: [
      `<page number="${page}" title="${toMaterial(title).replaceAll('"', "'")}">`,
      ...listHeadingLines(lines, part.start).map(toMaterial),
      ...part.lines.map(toMaterial),
      "</page>",
    ].join("\n"),
  }));
};

const listHeadingLines = (lines: readonly string[], start: number): string[] =>
  start === 0
    ? []
    : [
        ...lines.slice(0, Math.min(leadingLines, start)),
        "…",
        ...lines.slice(Math.max(leadingLines, start - precedingLines), start),
        "（ここから読む）",
      ].map((line) => line.slice(0, maximumCharactersOfLine));

const nutrientName =
  /^(?:エネルギー|熱量|カロリー|たんぱく質|タンパク質|脂質|炭水化物|食塩相当量)/u;
const minimumPagesToCompare = 5;
const maximumCharacters = 12_000;
const maximumCharactersOfPart = 9000;
const maximumCharactersOfLine = 1000;
const maximumLines = 200;
const leadingLines = 12;
const precedingLines = 8;
