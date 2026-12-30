import { R } from "@praha/byethrow";
import { isWithinDomain } from "../../src/domain/is-within-domain";
import { parseDomain } from "../../src/domain/parse-domain";
import { parseOfficialUrl } from "../../src/domain/parse-official-url";
import type { SourceFailure } from "../../src/domain/registration";
import { toSourceLines } from "../../src/domain/to-source-lines";
import { composeTextReading } from "../compose-text-reading";
import { computeDigest } from "../compute-digest";
import { type FetchedSource, fetchSource, type SourceToRead } from "../fetch-source";
import { hasBrokenLetters } from "../has-broken-letters";
import { isHtml } from "../is-html";
import { isPdf } from "../is-pdf";
import type { OpenedPage, PageContent, PagesToOpen } from "../opened-page";
import type { PageRenderer } from "../page-renderer";
import { readPdfPages } from "../read-pdf-pages";
import { readHtmlContent } from "./read-html-content";
import { readImageMediaType } from "./read-image-media-type";
import type { ReadContent } from "./read-content";

type PageOpening = Omit<PagesToOpen, "urls"> & {
  render: PageRenderer["render"];
  reserveImageBytes: (byteLength: number) => boolean;
};

export const openPage = async (url: string, opening: PageOpening): Promise<OpenedPage> => {
  const opened = await R.pipe(
    toPermittedSource(url, opening),
    R.andThen(fetchSource),
    R.andThen((fetched) =>
      R.pipe(
        readContent(fetched, opening),
        R.map((read) => ({ ...read, passedHosts: fetched.passedHosts })),
      ),
    ),
  );
  return R.isSuccess(opened)
    ? { url, result: "opened", ...opened.value }
    : { url, result: "failed", failure: opened.error };
};

const toPermittedSource = (
  url: string,
  { domains, stoppedDomains, linkedFiles }: PageOpening,
): R.Result<SourceToRead, SourceFailure> => {
  const fileDomain = linkedFiles.includes(url)
    ? parseDomain(URL.parse(url)?.hostname ?? "")
    : undefined;
  const permittedDomains = fileDomain === undefined ? domains : [...domains, fileDomain];
  const permittedUrl = parseOfficialUrl(url, { domains: permittedDomains });
  return permittedUrl === undefined
    ? R.fail({ reason: "unofficial_redirect", location: url })
    : R.succeed({ url: permittedUrl, domains: permittedDomains, stoppedDomains });
};

const readContent = (
  fetched: FetchedSource,
  opening: PageOpening,
): R.ResultMaybeAsync<ReadContent, SourceFailure> => {
  const { body, contentType, url } = fetched;
  if (isPdf(body)) return readPdfContent(body, opening);
  const mediaType = readImageMediaType(body);
  if (mediaType !== undefined) {
    return readImageContent({ bytes: body, mediaType, pageCount: 1, linesByPage: [] }, opening);
  }
  const { hostname } = new URL(url);
  if (!opening.domains.some((domain) => isWithinDomain(hostname, domain))) {
    return R.fail({ reason: "unofficial_redirect", location: url });
  }
  return isHtml(contentType) ? readHtmlContent(fetched, opening) : R.fail({ reason: "unreadable" });
};

const readPdfContent = (
  pdf: Uint8Array,
  opening: PageOpening,
): R.ResultAsync<ReadContent, SourceFailure> =>
  R.pipe(
    // unpdf は渡したバイト列を切り離して使えなくする
    readPdfPages(pdf.slice()),
    R.andThen(async (pages) => {
      const reading = await composeTextReading(pages);
      const linesByPage = pages.map((page) => toSourceLines([page]));
      const lines = linesByPage.flat();
      const isBroken = hasBrokenLetters(lines);
      return R.isFailure(reading) || isBroken
        ? readImageContent(
            {
              bytes: pdf,
              mediaType: "application/pdf",
              pageCount: pages.length,
              linesByPage: isBroken ? linesByPage : [],
            },
            opening,
          )
        : R.succeed<ReadContent>({
            title: "",
            contentHash: reading.value.contentHash,
            content: { kind: "pdf", lines },
          });
    }),
  );

const readImageContent = async (
  image: Omit<Extract<PageContent, { kind: "image" }>, "kind">,
  { reserveImageBytes }: PageOpening,
): R.ResultAsync<ReadContent, SourceFailure> =>
  reserveImageBytes(image.bytes.byteLength)
    ? R.succeed({
        title: "",
        contentHash: await computeDigest(image.bytes),
        content: { kind: "image", ...image },
      })
    : R.fail({ reason: "source_error", cause: { type: "too_large" } });
