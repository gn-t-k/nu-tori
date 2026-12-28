import { WorkerEntrypoint } from "cloudflare:workers";
import { type PdfReading, readPdfPages } from "./read-pdf-pages";

export default class PdfReader extends WorkerEntrypoint {
  // Cloudflare は、fetch などのハンドラを1つも持たない Worker のデプロイを断る（10068）
  override fetch(): Response {
    return new Response(null, { status: 404 });
  }

  readPages(pdf: Uint8Array): Promise<PdfReading> {
    return readPdfPages(pdf);
  }
}
