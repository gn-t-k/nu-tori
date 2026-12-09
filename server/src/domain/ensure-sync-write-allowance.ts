import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import type { LedgerStore } from "./sync-ledger/ledger-store";

export const ensureSyncWriteAllowance = (
  ledgerStore: Pick<LedgerStore<string>, "countWriteReceiptsAfter">,
  now: Date,
): R.Result<void, SyncWriteAllowanceExhaustedError> =>
  ledgerStore.countWriteReceiptsAfter(new Date(now.getTime() - allowanceWindowMilliseconds)) <
  maximumWritesPerWindow
    ? R.succeed()
    : R.fail(new SyncWriteAllowanceExhaustedError());

export class SyncWriteAllowanceExhaustedError extends ErrorFactory({
  name: "SyncWriteAllowanceExhaustedError",
  message: "直近 24 時間の書き込みの数が上限に届いている",
}) {}

const allowanceWindowMilliseconds = 24 * 60 * 60 * 1000;
const maximumWritesPerWindow = 30_000;
