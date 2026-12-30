import type { Element } from "domhandler";
import { DomUtils, parseDocument } from "htmlparser2";
import type { PageLink } from "../opened-page";

type HtmlOutline = { title: string; links: PageLink[] };

export const readHtmlOutline = (html: string, url: string): HtmlOutline => {
  const { children } = parseDocument(html);
  const findTags = (name: string): Element[] => DomUtils.getElementsByTagName(name, children);
  const [title] = findTags("title");
  const [base] = findTags("base");
  const baseUrl = URL.parse(base?.attribs["href"] ?? "", url)?.href ?? url;
  const references = [
    ...findTags("a").map((element) => ({
      text: readLinkText(element),
      reference: element.attribs["href"],
    })),
    ...findTags("iframe").map(({ attribs }) => ({
      text: attribs["title"] ?? "",
      reference: attribs["src"],
    })),
    ...findTags("img")
      .filter(isLargeImage)
      .map(({ attribs }) => ({
        text: `画像 ${attribs["alt"] ?? ""}`,
        reference: attribs["src"],
      })),
  ];
  const textByUrl = new Map<string, string>();
  for (const { text, reference } of references) {
    const linked = toLinkedUrl(reference, baseUrl);
    if (linked !== undefined) textByUrl.set(linked, textByUrl.get(linked) || collapseSpaces(text));
  }
  return {
    title: title === undefined ? "" : collapseSpaces(DomUtils.innerText(title)),
    links: Array.from(textByUrl, ([linked, text]) => ({ text, url: linked })),
  };
};

const readLinkText = (anchor: Element): string => {
  const text = DomUtils.innerText(anchor);
  const [image] = DomUtils.getElementsByTagName("img", anchor);
  return text.trim() === "" ? (image?.attribs["alt"] ?? "") : text;
};

const isLargeImage = ({ attribs }: Element): boolean =>
  !(Number.parseInt(attribs["width"] ?? "", 10) < minimumImageWidth);

const minimumImageWidth = 500;

const toLinkedUrl = (reference: string | undefined, baseUrl: string): string | undefined => {
  const url = reference === undefined ? null : URL.parse(reference, baseUrl);
  if (url?.protocol !== "https:") return undefined;
  url.hash = "";
  return url.href;
};

const collapseSpaces = (text: string): string => text.replaceAll(/\s+/gu, " ").trim();
