import type { Domain } from "../src/domain/parse-domain";
import type { SourceFailure } from "../src/domain/registration";
import type { SourceLine } from "../src/domain/to-source-lines";

export type PagesToOpen = {
  urls: readonly string[];
  domains: readonly Domain[];
  stoppedDomains: readonly string[];
  linkedFiles: readonly string[];
  isRendered: boolean;
};

export type OpenedPage =
  | {
      url: string;
      result: "opened";
      passedHosts: string[];
      contentHash: string;
      title: string;
      content: PageContent;
    }
  | { url: string; result: "failed"; failure: SourceFailure };

export type PageContent =
  | { kind: "html"; lines: SourceLine[]; links: PageLink[] }
  | { kind: "pdf"; lines: SourceLine[] }
  | {
      kind: "image";
      mediaType: ImageMediaType;
      bytes: Uint8Array;
      pageCount: number;
      linesByPage: SourceLine[][];
    };

export type PageLink = { text: string; url: string };

export type ImageMediaType =
  | "application/pdf"
  | "image/gif"
  | "image/jpeg"
  | "image/png"
  | "image/webp";
