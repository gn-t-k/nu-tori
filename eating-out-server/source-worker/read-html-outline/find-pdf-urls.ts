import { toLinkedUrl } from "./to-linked-url";

export const findPdfUrls = (text: string, baseUrl: string): string[] =>
  pdfExtension.test(text)
    ? unescapeScript(text)
        .split(/["'`<>{}\\\r\n]|(?<=\.pdf)(?![\w?#%./-])/iu)
        .filter((piece) => pdfExtension.test(piece))
        .flatMap(splitReferences)
        .flatMap((reference) => resolvePdfUrls(reference, baseUrl))
    : [];

const pdfExtension = /\.pdf/iu;

const unescapeScript = (text: string): string =>
  text
    .replaceAll(/\\{1,8}u([\da-f]{4})/giu, (_, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replaceAll(/\\{1,8}(?=["'/])/gu, "");

const splitReferences = (piece: string): string[] => {
  const text = piece.replace(/^[\s,;|]+/u, "").trimEnd();
  const isReference = /^(?:https?:|\.{0,2}\/)/iu.test(text) || !/[\s=;:]/u.test(text);
  return isReference ? [text] : text.split(/[\s(),;=]+/u);
};

const resolvePdfUrls = (reference: string, baseUrl: string): string[] => {
  const url = toLinkedUrl(reference, baseUrl);
  if (url === undefined) return [];
  if (isPdfUrl(url)) return [url];
  // PDF を見せるページは、PDF の URL をクエリで受け取る
  return [...new URL(url).searchParams.values()].flatMap((value) => {
    const viewed = toLinkedUrl(value, url);
    return viewed !== undefined && isPdfUrl(viewed) ? [viewed] : [];
  });
};

const isPdfUrl = (url: string): boolean => /[^/]\.pdf$/iu.test(new URL(url).pathname);
