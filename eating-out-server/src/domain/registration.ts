import type { CheckReport, TableRejection } from "./check-menu-rows";
import type { MenuRow, NonEmpty } from "./menu-row";
import type { Domain } from "./parse-domain";
import type { OfficialUrl } from "./parse-official-url";

export type SourceRequest = {
  shop: string;
  domains: NonEmpty<Domain>;
  url: OfficialUrl;
};

export type SourceFailure =
  | { reason: "stopped" }
  | { reason: "unofficial_redirect"; location: string }
  | { reason: "robots_disallowed"; host: string }
  | { reason: "robots_unreachable"; host: string }
  | { reason: "source_error"; cause: SourceErrorCause }
  | { reason: "unreadable" };

export type SourceErrorCause =
  | { type: "status"; status: number }
  | { type: "network" }
  | { type: "timeout" }
  | { type: "too_large" }
  | { type: "too_many_redirects" }
  | { type: "source_reader" };

export type ReadSourceAnswer =
  | { result: "read"; text: string; contentHash: string }
  | { result: "refused"; failure: SourceFailure };

export type Registration = SourceRequest & {
  calledNames: string[];
  isReplacement: boolean;
  contentHash: string;
  rows: NonEmpty<MenuRow>;
};

export type RegisterAnswer =
  | ({
      result: "registered";
      menu: "added" | "unchanged";
      savedSizeCount: number;
    } & CheckReport)
  | {
      result: "refused";
      failure:
        | SourceFailure
        | { reason: "content_changed" }
        | { reason: "retracted" }
        | NameConflict
        | UnconfirmedReplacement;
    }
  | ({ result: "table_rejected"; rejection: TableRejection } & CheckReport);

export type NameConflict = { reason: "name_of_another_shop"; names: string[] };

export type UnconfirmedReplacement = {
  reason: "unconfirmed_replacement";
  current: MenuOutline;
  next: MenuOutline;
};

type MenuOutline = { itemCount: number; url: OfficialUrl };
