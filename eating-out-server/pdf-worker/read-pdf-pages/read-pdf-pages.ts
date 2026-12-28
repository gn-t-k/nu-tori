import { getDocumentProxy } from "unpdf";
import type { SourceCell, SourcePage } from "../../src/domain/source-page";

export type PdfReading = { result: "read"; pages: SourcePage[] } | { result: "unreadable" };

export const readPdfPages = async (pdf: Uint8Array): Promise<PdfReading> => {
  const document = await getDocumentProxy(pdf).catch((error: unknown) => {
    if (isUnreadablePdfError(error)) return undefined;
    throw error;
  });
  if (document === undefined) return { result: "unreadable" };
  const pages: SourcePage[] = [];
  for (let number = 1; number <= document.numPages; number++) {
    const page = await document.getPage(number);
    pages.push({ cells: await readCells(page) });
    page.cleanup();
  }
  await document.loadingTask.destroy();
  return { result: "read", pages };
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
    const [, , skew = 0, scale = 0, left = 0, baseline = 0]: number[] = item.transform;
    const [x = 0, y = 0]: number[] = viewport.convertToViewportPoint(left, baseline);
    const height = Math.hypot(skew, scale) || item.height;
    return [{ text: item.str, x, y, width: item.width, height }];
  });
};
