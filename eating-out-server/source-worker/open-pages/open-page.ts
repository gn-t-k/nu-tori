import { R } from "@praha/byethrow";
import { isWithinDomain } from "../../src/domain/is-within-domain";
import { parseDomain } from "../../src/domain/parse-domain";
import { parseOfficialUrl } from "../../src/domain/parse-official-url";
import type { SourceFailure } from "../../src/domain/registration";
import { composeTextReading } from "../compose-text-reading";
import { computeDigest } from "../compute-digest";
import { type FetchedSource, fetchSource, type SourceToRead } from "../fetch-source";
import { isHtml } from "../is-html";
import { isPdf } from "../is-pdf";
import type { ImageMediaType, OpenedPage, PagesToOpen } from "../opened-page";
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
  if (mediaType !== undefined) return readImageContent(body, mediaType, opening);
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
    R.andThen((pages) =>
      R.pipe(
        composeTextReading(pages),
        R.map(({ lines, contentHash }): ReadContent => ({
          title: "",
          contentHash,
          content: { kind: "text", lines, links: [] },
        })),
        R.orElse(() => readImageContent(pdf, "application/pdf", opening)),
      ),
    ),
  );

const readImageContent = async (
  bytes: Uint8Array,
  mediaType: ImageMediaType,
  { reserveImageBytes }: PageOpening,
): R.ResultAsync<ReadContent, SourceFailure> =>
  reserveImageBytes(bytes.byteLength)
    ? R.succeed({
        title: "",
        contentHash: await computeDigest(bytes),
        content: { kind: "image", mediaType, bytes },
      })
    : R.fail({ reason: "source_error", cause: { type: "too_large" } });
