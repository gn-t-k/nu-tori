import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import type { FirstSignInStore } from "../../domain/record-first-sign-in";
import type { RecordId } from "../../domain/record-id";
import type { LedgerStore } from "../../domain/sync-ledger/ledger-store";
import { isMeasuredBeforeStartedOn } from "../../weight-record/domain/is-measured-before-started-on";
import type { WeightRecord } from "../../weight-record/domain/weight-record";
import type { WeightRecordStore } from "../../weight-record/domain/weight-record-store";

export const findCorrectableWeight = (
  stores: {
    ledger: Pick<LedgerStore<"weight_record">, "isCreatedByPlugin">;
    weightRecord: Pick<WeightRecordStore, "find">;
    firstSignIn: Pick<FirstSignInStore, "findStartedOn">;
  },
  weightId: RecordId,
): R.Result<WeightRecord, PluginWeightNotCorrectableError> => {
  const current = stores.weightRecord.find(weightId);
  if (current === undefined) {
    return R.fail(new PluginWeightNotCorrectableError({ reason: "not_found" }));
  }
  if (!stores.ledger.isCreatedByPlugin({ recordType: "weight_record", recordId: weightId })) {
    return R.fail(new PluginWeightNotCorrectableError({ reason: "not_recorded_by_plugin" }));
  }
  return isMeasuredBeforeStartedOn(current, stores.firstSignIn.findStartedOn())
    ? R.fail(new PluginWeightNotCorrectableError({ reason: "before_started_on" }))
    : R.succeed(current);
};

export class PluginWeightNotCorrectableError extends ErrorFactory({
  name: "PluginWeightNotCorrectableError",
  message: ({ reason }) => `プラグインから直せない体重: ${reason}`,
  fields: ErrorFactory.fields<{
    reason: "not_found" | "not_recorded_by_plugin" | "before_started_on";
  }>(),
}) {}
