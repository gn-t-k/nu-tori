import type { ExploredPage } from "./create-site-explorer";

// 選んだページか、選んだページを並べる一覧と同じ形の URL で、まだ選んでも開いてもいないもの
export const findSimilarLinks = (
  pages: readonly ExploredPage[],
  chosenUrls: ReadonlySet<string>,
): string[] => {
  const known = new Set([...chosenUrls, ...pages.map(({ url }) => url)]);
  const lists = pages.slice(1).filter(({ links }) => links.some(({ url }) => chosenUrls.has(url)));
  const shapes = new Set([...chosenUrls, ...lists.map(({ url }) => url)].map(toShape));
  return [...new Set(pages.flatMap(({ links }) => links.map(({ url }) => url)))].filter(
    (url) => !known.has(url) && shapes.has(toShape(url)),
  );
};

const toShape = (text: string): string => {
  const { hostname, pathname, searchParams } = new URL(text);
  return `${hostname}${pathname.replace(/[^/]*$/u, "*")}?${[...searchParams.keys()].join("&")}`;
};
