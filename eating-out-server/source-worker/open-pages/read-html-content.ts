import { R } from "@praha/byethrow";
import type { SourceFailure } from "../../src/domain/registration";
import { composeTextReading, type TextReading } from "../compose-text-reading";
import { decodeHtml } from "../decode-html";
import type { FetchedSource } from "../fetch-source";
import { hasKcalValue } from "../has-kcal-value";
import type { PagesToOpen } from "../opened-page";
import type { PageRenderer } from "../page-renderer";
import { readHtmlOutline } from "../read-html-outline";
import { readHtmlPages } from "../read-html-pages";
import type { ReadContent } from "./read-content";

export const readHtmlContent = async (
  { body, contentType, url }: FetchedSource,
  { isRendered, render }: Pick<PagesToOpen, "isRendered"> & Pick<PageRenderer, "render">,
): R.ResultAsync<ReadContent, SourceFailure> => {
  const html = decodeHtml(body, contentType);
  const unrendered = await readHtml(html);
  const published =
    R.isSuccess(unrendered) && hasKcalValue(unrendered.value.text) ? unrendered.value : undefined;
  if (!isRendered && published !== undefined) return R.succeed(toContent(published, html, url));
  return R.pipe(
    render({ url, html }),
    R.andThen((renderedHtml) =>
      R.pipe(
        readHtml(renderedHtml),
        R.map((rendered) =>
          toContent(
            { ...rendered, contentHash: (published ?? rendered).contentHash },
            renderedHtml,
            url,
          ),
        ),
      ),
    ),
    R.orElse((failure) =>
      isRendered && R.isSuccess(unrendered)
        ? R.succeed(toContent(unrendered.value, html, url))
        : R.fail(failure),
    ),
  );
};

const readHtml = async (html: string): R.ResultAsync<TextReading, { reason: "unreadable" }> => {
  try {
    return await R.pipe(readHtmlPages(html), R.andThen(composeTextReading));
  } catch (error) {
    if (error instanceof RangeError) return R.fail({ reason: "unreadable" });
    throw error;
  }
};

const toContent = ({ lines, contentHash }: TextReading, html: string, url: string): ReadContent => {
  const { title, links } = readHtmlOutline(html, url);
  return { title, contentHash, content: { kind: "html", lines, links } };
};
