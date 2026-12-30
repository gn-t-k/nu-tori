import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import type { WeightRecordWrite } from "../../weight-record/domain/weight-record-write";
import { deriveRecordId } from "./derive-record-id";
import { resolveRecordedAt } from "./resolve-recorded-at";

export type PluginWeightRequest = {
  clientId: string;
  requestId: string;
  weightKilograms: number;
  // 使う人の現地の日時（「2026-12-30T08:15」の形）。省いたら今
  measuredAt: string | undefined;
};

export const composePluginWeightWrite = async (
  { clientId, requestId, weightKilograms, measuredAt: localMeasuredAt }: PluginWeightRequest,
  { now, timeZone }: { now: Date; timeZone: string },
): R.ResultAsync<
  Extract<WeightRecordWrite, { type: "create_weight_record" }>,
  PluginWeightUnacceptableError
> => {
  if (!isWithinAcceptedRange("weightKilograms", weightKilograms)) {
    return R.fail(new PluginWeightUnacceptableError({ reason: "weight_out_of_range" }));
  }
  const measuredAt = resolveRecordedAt(localMeasuredAt, { now, timeZone });
  if (measuredAt === undefined) {
    return R.fail(new PluginWeightUnacceptableError({ reason: "measured_at_unacceptable" }));
  }
  const weightRecordId = await deriveRecordId(
    "weight_record",
    clientId,
    requestId,
    measuredAt.idSeed,
    weightKilograms,
  );
  return R.succeed({
    id: await deriveRecordId("create_weight_record", weightRecordId),
    type: "create_weight_record",
    weightRecord: {
      id: weightRecordId,
      weightKg: weightKilograms,
      measuredAt: measuredAt.instant,
      timeZone,
      imported: undefined,
    },
  });
};

export class PluginWeightUnacceptableError extends ErrorFactory({
  name: "PluginWeightUnacceptableError",
  message: ({ reason }) => `プラグインから届いた体重を受け付けない: ${reason}`,
  fields: ErrorFactory.fields<{ reason: "weight_out_of_range" | "measured_at_unacceptable" }>(),
}) {}
