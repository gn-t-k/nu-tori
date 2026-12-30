import { match } from "ts-pattern";
import type { SyncClientState } from "./sync-client-state";

export type SyncPushSource =
  | { type: "device"; clientState: SyncClientState }
  | { type: "plugin"; clientId: string; timeZone: string };

export const timeZoneOfPushSource = (source: SyncPushSource): string =>
  match(source)
    .with({ type: "device" }, ({ clientState }) => clientState.timeZone)
    .with({ type: "plugin" }, ({ timeZone }) => timeZone)
    .exhaustive();
