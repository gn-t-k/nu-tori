import { match } from "ts-pattern";
import type { SyncWriteAllowanceExhaustedError } from "../../domain/ensure-sync-write-allowance";
import type { PluginRecordAlreadyDeletedError } from "../domain/plugin-record-already-deleted-error";

type RecordFailure = Pick<
  SyncWriteAllowanceExhaustedError | PluginRecordAlreadyDeletedError,
  "name"
>;

export const describeRecordFailure = ({ name }: RecordFailure): string =>
  match(name)
    .with(
      "PluginRecordAlreadyDeletedError",
      () =>
        "同じ requestId と同じ内容の記録は、もう消してあるので、記録しなかった。もう一度記録するなら、新しい requestId で送る。",
    )
    .with(
      "SyncWriteAllowanceExhaustedError",
      () => "この 24 時間の記録の数が上限に届いているので、記録しなかった。時間をおいてやり直す。",
    )
    .exhaustive();
