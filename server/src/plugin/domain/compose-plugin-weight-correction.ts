import { R } from "@praha/byethrow";
import type { RecordId } from "../../domain/record-id";
import type { WeightRecord } from "../../weight-record/domain/weight-record";
import type { WeightRecordWrite } from "../../weight-record/domain/weight-record-write";
import {
  ensureAcceptableWeight,
  type PluginWeightRequest,
  type PluginWeightUnacceptableError,
  resolveMeasuredAt,
} from "./compose-plugin-weight-write";
import { deriveRecordId } from "./derive-record-id";

export type PluginWeightCorrection = PluginWeightRequest & { correctsWeightId: RecordId };

type CorrectionWrite = Extract<WeightRecordWrite, { type: "update_weight_record" }>;

// 直す相手を読んでから書くまでに待つと、間にアプリの直しや削除が入りうるので、相手は書く直前に受ける
export const composePluginWeightCorrection = (
  { clientId, requestId, correctsWeightId, weightKilograms, measuredAt }: PluginWeightCorrection,
  { now, timeZone }: { now: Date; timeZone: string },
): R.ResultAsync<(current: WeightRecord) => CorrectionWrite, PluginWeightUnacceptableError> =>
  R.pipe(
    ensureAcceptableWeight(weightKilograms),
    R.andThen(() =>
      // 省いた日時は、今でなく、元の測った時刻のままにする
      measuredAt === undefined
        ? R.succeed(undefined)
        : resolveMeasuredAt(measuredAt, { now, timeZone }),
    ),
    R.andThen(async (corrected) => {
      const writeId = await deriveRecordId(
        "update_weight_record",
        clientId,
        requestId,
        correctsWeightId,
        corrected?.idSeed ?? null,
        weightKilograms,
      );
      return R.succeed((current: WeightRecord): CorrectionWrite => ({
        id: writeId,
        type: "update_weight_record",
        weightRecord: {
          id: current.id,
          weightKg: weightKilograms,
          version: current.version + 1,
          ...(corrected === undefined
            ? { measuredAt: current.measuredAt, timeZone: current.timeZone }
            : { measuredAt: corrected.instant, timeZone }),
        },
      }));
    }),
  );
