import { hasKcalValue } from "../../../source-worker/has-kcal-value";
import { maximumPagesToOpen } from "../../../source-worker/maximum-pages-to-open";
import type { OpenedPage, PageContent, PageLink } from "../../../source-worker/opened-page";
import type { Domain } from "../parse-domain";
import { parseOfficialUrl } from "../parse-official-url";
import { researchLimits } from "../research-limits";
import { createWordMatcher } from "./create-word-matcher";
import { findSimilarLinks } from "./find-similar-links";

export type SiteFinding =
  | {
      result: "chosen";
      pageUrls: string[];
      // 選んだページへのリンクが多い順。先頭が、返事の出どころになる
      listPages: { url: string; contentHash: string }[];
    }
  | { result: "not_published" }
  | { result: "refused" };

// words は、| で並べた語。道具の返事は、AI に見せる文。開けるのと選べるのは、検索の結果か、開いたページのリンクにある URL だけ
export type SiteExplorer = {
  search: (words: string, find: (words: string) => Promise<PageLink[]>) => Promise<string>;
  openPage: (url: string) => Promise<string>;
  openPages: (urls: readonly string[]) => Promise<string>;
  findLines: (page: number, words: string) => string;
  listLinks: (page: number, words: string) => string;
  choosePage: (url: string) => string;
  chooseLinks: (pages: readonly number[], urlWords: string) => string;
  finish: (result: SiteFinding["result"]) => string;
  isFinished: () => boolean;
  readFinding: () => SiteFinding | undefined;
};

export type ExploredPage = {
  url: string;
  title: string;
  contentHash: string;
  kind: PageContent["kind"];
  lines: string[];
  links: PageLink[];
};

export const createSiteExplorer = (
  domains: readonly Domain[],
  open: (urls: readonly string[]) => Promise<OpenedPage[]>,
): SiteExplorer => {
  const pages: ExploredPage[] = [];
  const knownUrls = new Set(domains.map((domain) => `https://${domain}/`));
  const chosenUrls = new Set<string>();
  const listPages = new Set<ExploredPage>();
  let finished: SiteFinding["result"] | undefined;
  let hasPointedOutLeftPages = false;
  let hasTriedToOpen = false;
  let searchCount = 0;

  const learn = (opened: OpenedPage): ExploredPage | undefined => {
    if (opened.result === "failed") return undefined;
    const { url, title, contentHash, content } = opened;
    const lines = (content.kind === "image" ? content.linesByPage.flat() : content.lines).map(
      ({ text }) => text,
    );
    const links = content.kind === "html" ? content.links : [];
    const page = {
      url,
      title,
      contentHash,
      kind: content.kind,
      lines,
      links: links.flatMap((link) => {
        const linkedUrl = toHttpsUrl(link.url);
        return linkedUrl === undefined ? [] : [{ text: link.text, url: linkedUrl }];
      }),
    };
    pages.push(page);
    for (const link of page.links) knownUrls.add(link.url);
    return page;
  };

  const openUnknown = async (urls: readonly string[]): Promise<Map<string, OpenedPage>> => {
    hasTriedToOpen ||= urls.length > 0;
    const opened = await open(urls.filter((url) => !pages.some((page) => page.url === url)));
    return new Map(opened.map((page) => [page.url, page]));
  };

  const describe = (url: string, opened: Map<string, OpenedPage>): string => {
    const answer = opened.get(url);
    if (answer?.result === "failed") return `${url}: 開けない（${answer.failure.reason}）`;
    const known = pages.find((page) => page.url === url);
    const page = known ?? (answer && learn(answer));
    return page === undefined ? `${url}: 開けない` : outline(page, pages.indexOf(page) + 1);
  };

  const permit = (text: string): string | undefined => {
    const url = toHttpsUrl(text);
    return url !== undefined && knownUrls.has(url) ? url : undefined;
  };

  const choose = (url: string): void => {
    if (chosenUrls.size < researchLimits.pagesPerSearch) chosenUrls.add(url);
  };

  const readPage = (number: number, read: (page: ExploredPage) => string): string => {
    const page = pages[number - 1];
    return page === undefined ? "失敗: その番号のページは開いていない" : read(page);
  };

  const findLinkingPage = (url: string): ExploredPage | undefined =>
    pages.findLast((page) => page.url !== url && page.links.some((link) => link.url === url));

  const countChosenLinks = ({ links }: ExploredPage): number =>
    new Set(links.flatMap(({ url }) => (chosenUrls.has(url) ? [url] : []))).size;

  const listLeftPages = (): string[] => {
    const withValues = pages.filter(
      ({ url, kind, lines }) =>
        !chosenUrls.has(url) &&
        lines.some(hasKcalValue) &&
        (kind === "html" || findLinkingPage(url) !== undefined),
    );
    const left = findSimilarLinks(pages, chosenUrls);
    return [
      ...(withValues.length === 0
        ? []
        : [
            "kcal の付いた値があるのに、選んでいないページ:",
            ...withValues.slice(0, maximumLeftPages).map(({ url }) => url),
          ]),
      ...(left.length === 0
        ? []
        : [
            `選んだものと同じ形で、まだ選んでも開いてもいないリンク（${left.length} 件）:`,
            ...left.slice(0, maximumLeftPages),
          ]),
    ];
  };

  return {
    search: async (words, find) => {
      if (!hasTriedToOpen) return "失敗: 先に公式のトップを開き、リンクから探す";
      if (searchCount === maximumSearches) return `失敗: 検索は ${maximumSearches} 回まで`;
      searchCount += 1;
      const found = (await find(words)).flatMap(({ text, url }) => {
        const officialUrl = parseOfficialUrl(url, { domains });
        return officialUrl === undefined ? [] : [{ text, url: officialUrl }];
      });
      for (const { url } of found) knownUrls.add(url);
      return writeLinks(found);
    },
    openPage: async (text) => {
      const url = permit(text);
      if (url === undefined) return unknownUrl;
      const described = describe(url, await openUnknown([url]));
      const page = pages.find((known) => known.url === url);
      return page === undefined
        ? described
        : [
            described,
            writeLines(page).slice(0, maximumCharactersOfOpening),
            "栄養らしいリンク:",
            writeLinks(page.links.filter(isNutritionLink)),
          ].join("\n");
    },
    openPages: async (texts) => {
      const requested = texts
        .slice(0, maximumPagesToOpen)
        .map((text) => ({ text, url: permit(text) }));
      const opened = await openUnknown([
        ...new Set(requested.flatMap(({ url }) => (url === undefined ? [] : [url]))),
      ]);
      return requested
        .map(({ text, url }) =>
          url === undefined ? `${text}: ${unknownUrl}` : describe(url, opened),
        )
        .join("\n");
    },
    findLines: (number, words) =>
      readPage(number, ({ lines }) => {
        const matches = createWordMatcher(words);
        const found = lines.flatMap((line, index) =>
          matches(line) ? [`${index + 1}: ${line.slice(0, maximumCharactersOfLine)}`] : [],
        );
        return found.length === 0 ? "無い" : found.slice(0, maximumFoundLines).join("\n");
      }),
    listLinks: (number, words) =>
      readPage(number, ({ links }) => {
        const matches = createWordMatcher(words);
        return writeLinks(links.filter(({ text, url }) => matches(text) || matches(url)));
      }),
    choosePage: (text) => {
      const url = permit(text);
      if (url === undefined) return unknownUrl;
      const linking = findLinkingPage(url);
      if (linking === undefined) {
        const page = pages.find((known) => known.url === url);
        if (page === undefined) return unopenedUrl;
        if (page.kind !== "html") return unlinkedFile;
      }
      choose(url);
      if (linking !== undefined) listPages.add(linking);
      return `選んだページは ${chosenUrls.size} 件`;
    },
    chooseLinks: (numbers, urlWords) => {
      if (urlWords.replaceAll("|", "").trim() === "") return "失敗: URL に含まれる語が無い";
      const matches = createWordMatcher(urlWords);
      const before = chosenUrls.size;
      for (const page of numbers.flatMap((number) => pages[number - 1] ?? [])) {
        const urls = page.links
          .map(({ url }) => url)
          .filter((url) => matches(url) && parseOfficialUrl(url, { domains }) !== undefined);
        for (const url of urls) choose(url);
        if (urls.length > 0) listPages.add(page);
      }
      return `${chosenUrls.size - before} 件足した。選んだページは ${chosenUrls.size} 件`;
    },
    finish: (result) => {
      if (result === "chosen") {
        if (chosenUrls.size === 0) return "失敗: まだ1件も選んでいない";
        const left = listLeftPages();
        if (left.length > 0 && !hasPointedOutLeftPages) {
          hasPointedOutLeftPages = true;
          return [
            "失敗: 次のページが残っている。店内の今のメニューの分類か品なら開くか選び、要らなければもう一度 finish する。",
            ...left,
          ].join("\n");
        }
      }
      finished = result;
      return "終わり";
    },
    isFinished: () => finished !== undefined,
    readFinding: () => {
      const result = finished ?? (chosenUrls.size === 0 ? undefined : "chosen");
      if (result === undefined || result !== "chosen") return result && { result };
      return {
        result,
        pageUrls: [...chosenUrls],
        listPages: [...listPages]
          .filter(({ url }) => !chosenUrls.has(url))
          .toSorted((a, b) => countChosenLinks(b) - countChosenLinks(a))
          .map(({ url, contentHash }) => ({ url, contentHash })),
      };
    },
  };
};

const unknownUrl = "失敗: 検索の結果か、開いたページのリンクにある URL だけを使える";

const unopenedUrl = "失敗: このページはまだ開いていない。開いてから選ぶ";
// 検索の索引には、もうどこからもリンクされていない前の版のファイルが残る
const unlinkedFile =
  "失敗: 検索の結果にだけあるファイルは、前の版のことがある。同じファイルが、開いたページのリンクに別の書き方の URL であるなら、そちらを選ぶ。無ければ、それへリンクするページを開いてから選ぶ";

const toHttpsUrl = (text: string): string | undefined => {
  const url = URL.parse(text);
  if (url === null || url.protocol !== "https:") return undefined;
  url.hash = "";
  return url.href;
};

const isNutritionLink = ({ text, url }: PageLink): boolean =>
  nutritionWords.test(text) || nutritionWords.test(url);

const nutritionWords = /栄養|カロリー|アレル|成分|allerg|nutri|calor/iu;

const outline = ({ kind, title, url, lines, links }: ExploredPage, number: number): string =>
  `page ${number} (${kind === "image" ? "画像" : `${lines.length}行`}) ${title} ${url} リンク${links.length}件`;

const writeLines = ({ lines }: ExploredPage): string =>
  lines
    .slice(0, maximumOpeningLines)
    .map((line, index) => `${index + 1}: ${line.slice(0, maximumCharactersOfLine)}`)
    .join("\n");

const writeLinks = (links: readonly PageLink[]): string => {
  if (links.length === 0) return "無い";
  const written = links
    .slice(0, maximumLinks)
    .map(({ text, url }) => `${text.slice(0, 60)} ${url}`);
  const left = links.length - written.length;
  return [...written, ...(left > 0 ? [`（ほか ${left} 件）`] : [])].join("\n");
};

export const maximumSearches = 2;
const maximumOpeningLines = 60;
const maximumCharactersOfOpening = 5000;
const maximumCharactersOfLine = 200;
const maximumFoundLines = 40;
const maximumLinks = 100;
const maximumLeftPages = 60;
