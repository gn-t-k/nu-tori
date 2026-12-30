import { R } from "@praha/byethrow";
import type { OfficialUrl } from "../../src/domain/parse-official-url";
import type { SourceFailure } from "../../src/domain/registration";
import type { SourcePage } from "../../src/domain/source-page";
import { composeTextReading, type TextReading } from "../compose-text-reading";
import { decodeHtml } from "../decode-html";
import { type FetchedSource, fetchSource, type SourceToRead } from "../fetch-source";
import { isHtml } from "../is-html";
import { isPdf } from "../is-pdf";
import { readHtmlPages } from "../read-html-pages";
import { readPdfPages } from "../read-pdf-pages";

export type SourceReading = TextReading & { finalUrl: OfficialUrl; passedHosts: string[] };

export type SourceFingerprint = Pick<SourceReading, "contentHash" | "passedHosts">;

export const readSource = (source: SourceToRead): R.ResultAsync<SourceReading, SourceFailure> =>
  R.pipe(
    fetchSource(source),
    R.andThen((fetched) =>
      R.pipe(
        readPages(fetched),
        R.andThen(composeTextReading),
        R.map((reading) => ({
          ...reading,
          finalUrl: fetched.url,
          passedHosts: fetched.passedHosts,
        })),
      ),
    ),
  );

const readPages = ({
  body,
  contentType,
}: FetchedSource): R.ResultMaybeAsync<SourcePage[], SourceFailure> => {
  if (isPdf(body)) return readPdfPages(body);
  return isHtml(contentType)
    ? readHtmlPages(decodeHtml(body, contentType))
    : R.fail({ reason: "unreadable" });
};
