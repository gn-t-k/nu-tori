import { normalizeName } from "../normalize-name";
import type { SourceCell, SourcePage } from "../source-page";

export const readColumnAbove = (page: SourcePage, below: SourceCell): string =>
  page.cells
    .filter(
      ({ x, y, width }) =>
        y < below.y - below.height * 0.5 && x < below.x + below.width && x + width > below.x,
    )
    .toSorted((a, b) => a.y - b.y || a.x - b.x)
    .map(({ text }) => normalizeName(text))
    .filter((text) => !/^[\d,.円―\-●▲△○]*$/u.test(text))
    .join("");
