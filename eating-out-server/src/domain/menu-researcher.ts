import type { ImageMediaType } from "../../source-worker/opened-page";
import type { AiEstimate, AiModel, AiUsage } from "./compute-ai-cost";
import type { SiteExplorer } from "./create-site-explorer";
import type { Domain } from "./parse-domain";
import type { WrittenRow } from "./parse-written-row";

export type ShopToResearch = { name: string; domains: readonly Domain[] };

// undefined は、もう AI を呼んではいけないこと。呼べたら、返した関数に使った量を渡す
export type PermitCall = (estimate: AiEstimate) => Promise<RecordUsage | undefined>;
export type RecordUsage = (usage: AiUsage) => Promise<void>;

export type AiAnswer<T> =
  | { result: "answered"; value: T }
  | { result: "stopped" }
  | { result: "unusable"; errorType: string }
  | { result: "failed"; errorType: string };

export type ReadingRequest = {
  shopName: string;
  source:
    | { kind: "text"; text: string }
    | {
        kind: "image";
        page: number;
        mediaType: ImageMediaType;
        bytes: Uint8Array;
        pageCount: number;
        pagesToRead?: { first: number; last: number };
      };
  corrections?: string;
};

export type MenuResearcher = {
  model: AiModel;
  findPages: (
    request: { shop: ShopToResearch; today: string; explorer: SiteExplorer },
    permitCall: PermitCall,
    signal: AbortSignal,
  ) => Promise<AiAnswer<undefined>>;
  readRows: (
    request: ReadingRequest,
    permitCall: PermitCall,
    signal: AbortSignal,
  ) => Promise<AiAnswer<WrittenRow[]>>;
};
