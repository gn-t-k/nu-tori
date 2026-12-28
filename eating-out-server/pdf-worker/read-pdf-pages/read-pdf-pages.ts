import { getDocumentProxy } from "unpdf";
import { z } from "zod";
import type { SourceCell, SourcePage } from "../../src/domain/source-page";

export type PdfReading = { result: "read"; pages: SourcePage[] } | { result: "unreadable" };

export const readPdfPages = async (pdf: Uint8Array): Promise<PdfReading> => {
  const document = await getDocumentProxy(pdf).catch((error: unknown) => {
    if (isUnreadablePdfError(error)) return undefined;
    throw error;
  });
  if (document === undefined) return { result: "unreadable" };
  try {
    const pages: SourcePage[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      pages.push({ cells: await readCells(page) });
      page.cleanup();
    }
    return { result: "read", pages };
  } finally {
    await document.loadingTask.destroy();
  }
};

type PdfPage = Awaited<ReturnType<Awaited<ReturnType<typeof getDocumentProxy>>["getPage"]>>;

const isUnreadablePdfError = (error: unknown): boolean =>
  error instanceof Error &&
  (error.name === "InvalidPDFException" || error.name === "PasswordException");

const readCells = async (page: PdfPage): Promise<SourceCell[]> => {
  const { items } = await page.getTextContent();
  const viewport = page.getViewport({ scale: 1 });
  return items.flatMap((item) => {
    if (!("str" in item) || item.str.trim() === "") return [];
    const [, , skew, scale, left, baseline] = textTransform.parse(item.transform);
    const [x, y] = viewportPoint.parse(viewport.convertToViewportPoint(left, baseline));
    const height = Math.hypot(skew, scale) || item.height;
    return [{ text: item.str, x, y, width: item.width, height }];
  });
};

const coordinate = z.number();
const textTransform = z.tuple([
  coordinate,
  coordinate,
  coordinate,
  coordinate,
  coordinate,
  coordinate,
]);
const viewportPoint = z.tuple([coordinate, coordinate]);
