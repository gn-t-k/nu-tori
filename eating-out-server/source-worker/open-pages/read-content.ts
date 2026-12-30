import type { OpenedPage } from "../opened-page";

export type ReadContent = Pick<
  Extract<OpenedPage, { result: "opened" }>,
  "title" | "contentHash" | "content"
>;
