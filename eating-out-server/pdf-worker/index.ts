import { WorkerEntrypoint } from "cloudflare:workers";
import { type PdfReading, readPdfPages } from "./read-pdf-pages";

export default class PdfReader extends WorkerEntrypoint {
  readPages(pdf: Uint8Array): Promise<PdfReading> {
    return readPdfPages(pdf);
  }
}
