import { type AnyNode, type Element, isTag, isText } from "domhandler";
import { DomUtils, parseDocument } from "htmlparser2";
import type { PageLink } from "../opened-page";
import { findPdfUrls, resolvePdfUrls } from "./find-pdf-urls";
import { toLinkedUrl } from "./to-linked-url";

type HtmlOutline = { title: string; links: PageLink[] };

type Reference = { text: string; reference: string | undefined };

export const readHtmlOutline = (html: string, url: string): HtmlOutline => {
  const { children } = parseDocument(html);
  const findTags = (name: string): Element[] => DomUtils.getElementsByTagName(name, children);
  const [title] = findTags("title");
  const [base] = findTags("base");
  const baseUrl = URL.parse(base?.attribs["href"] ?? "", url)?.href ?? url;
  const readReferences = (name: string, attribute: string): Reference[] =>
    findTags(name).map((element) => ({
      text: readLinkText(element),
      reference: element.attribs[attribute],
    }));
  const references = [
    ...readReferences("a", "href"),
    ...readReferences("area", "href"),
    ...readReferences("iframe", "src"),
    ...readReferences("object", "data"),
    ...readReferences("embed", "src"),
    ...findTags("img")
      .filter(isLargeImage)
      .map(({ attribs }) => ({
        text: `画像 ${attribs["alt"] ?? ""}`,
        reference: attribs["src"],
      })),
    ...DomUtils.filter(() => true, children).flatMap((node) => listWrittenPdfs(node, baseUrl)),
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

const readLinkText = (element: Element): string => {
  const [image] = DomUtils.getElementsByTagName("img", element.children);
  const { title, alt } = element.attribs;
  const texts = [DomUtils.innerText(element), image?.attribs["alt"], title, alt];
  return texts.find((text) => text !== undefined && text.trim() !== "") ?? "";
};

const listWrittenPdfs = (node: AnyNode, baseUrl: string): Reference[] => {
  if (isTag(node)) {
    const urls = Object.entries(node.attribs).flatMap(([name, value]) => {
      if (attributesForPeople.has(name)) return [];
      return attributesOfUrl.has(name) && !/^\s*javascript:/iu.test(value)
        ? resolvePdfUrls(value, baseUrl)
        : findPdfUrls(value, baseUrl);
    });
    const text =
      urls.length === 0 ? "" : collapseSpaces(readLinkText(node)).slice(0, maximumTextLength);
    return urls.map((reference) => ({ text, reference }));
  }
  if (!isText(node)) return [];
  const isScript = node.parent !== null && isTag(node.parent) && node.parent.name === "script";
  const written = isScript ? [node.data] : (node.data.match(/https?:\/\/\S+/giu) ?? []);
  return written
    .flatMap((text) => findPdfUrls(text, baseUrl))
    .map((reference) => ({ text: "", reference }));
};

const attributesForPeople = new Set(["alt", "title", "download", "aria-label", "placeholder"]);
const attributesOfUrl = new Set(["href", "src", "data"]);
const maximumTextLength = 100;

const isLargeImage = ({ attribs }: Element): boolean =>
  !(Number.parseInt(attribs["width"] ?? "", 10) < minimumImageWidth);

const minimumImageWidth = 500;

const collapseSpaces = (text: string): string => text.replaceAll(/\s+/gu, " ").trim();
