import type { R } from "@praha/byethrow";
import type { SourceFailure } from "../src/domain/registration";

export type PageRenderer = {
  render: (page: { url: string; html: string }) => R.ResultAsync<string, SourceFailure>;
  close: () => Promise<void>;
};
