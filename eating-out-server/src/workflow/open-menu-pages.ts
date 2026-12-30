import type { OpenedPage, PagesToOpen } from "../../source-worker/opened-page";
import { parseOfficialUrl } from "../domain/parse-official-url";

export const openMenuPages = async (
  reader: Env["SOURCE_READER"],
  request: Omit<PagesToOpen, "linkedFiles">,
): Promise<OpenedPage[]> => {
  const { urls, domains } = request;
  if (urls.length === 0) return [];
  // 公式の外の URL は、公式のページからのリンクのときだけ選んである
  const linkedFiles = urls.filter((url) => parseOfficialUrl(url, { domains }) === undefined);
  const opened = await reader.openPages({ ...request, linkedFiles });
  if (urls.length === 1) return opened;
  const pages: OpenedPage[] = [];
  for (const page of opened) {
    pages.push(
      ...(isTooLarge(page)
        ? await reader.openPages({ ...request, linkedFiles, urls: [page.url] })
        : [page]),
    );
  }
  return pages;
};

// 一度に返せる画像の合計を超えたページも too_large になるので、1件だけなら開けることがある
const isTooLarge = (page: OpenedPage): boolean =>
  page.result === "failed" &&
  page.failure.reason === "source_error" &&
  page.failure.cause.type === "too_large";
