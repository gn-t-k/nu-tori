import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import type { WeightRecordWrite } from "../../weight-record/domain/weight-record-write";
import { deriveRecordId } from "./derive-record-id";
import { type RecordedAtProblem, resolveRecordedAt } from "./resolve-recorded-at";

export type PluginWeightRequest = {
  clientId: string;
  requestId: string;
  weightKilograms: number;
  // 使う人の現地の日時（「2026-12-30T08:15」の形）。省いたら今
  measuredAt: string | undefined;
};

export const composePluginWeightWrite = (
  { clientId, requestId, weightKilograms, measuredAt }: PluginWeightRequest,
  { now, timeZone }: { now: Date; timeZone: string },
): R.ResultAsync<
  Extract<WeightRecordWrite, { type: "create_weight_record" }>,
  PluginWeightUnacceptableError
> =>
  R.pipe(
    ensureAcceptableWeight(weightKilograms),
    R.andThen(() => resolveMeasuredAt(measuredAt, { now, timeZone })),
    R.andThen(async ({ instant, idSeed }) => {
      const weightRecordId = await deriveRecordId(
        "weight_record",
        clientId,
        requestId,
        idSeed,
        weightKilograms,
      );
      return R.succeed({
        id: await deriveRecordId("create_weight_record", weightRecordId),
        type: "create_weight_record" as const,
        weightRecord: {
          id: weightRecordId,
          weightKg: weightKilograms,
          measuredAt: instant,
          timeZone,
          imported: undefined,
        },
      });
    }),
  );

export const ensureAcceptableWeight = (
  weightKilograms: number,
): R.Result<void, PluginWeightUnacceptableError> =>
  isWithinAcceptedRange("weightKilograms", weightKilograms)
    ? R.succeed()
    : R.fail(new PluginWeightUnacceptableError({ problem: { type: "weight_out_of_range" } }));

export const resolveMeasuredAt = (
  localDateTime: string | undefined,
  situation: { now: Date; timeZone: string },
) =>
  R.pipe(
    resolveRecordedAt(localDateTime, situation),
    R.mapError(
      (measuredAt) =>
        new PluginWeightUnacceptableError({
          problem: { type: "measured_at_unacceptable", measuredAt },
        }),
    ),
  );

export class PluginWeightUnacceptableError extends ErrorFactory({
  name: "PluginWeightUnacceptableError",
  message: ({ problem }) => `プラグインから届いた体重を受け付けない: ${problem.type}`,
  fields: ErrorFactory.fields<{
    problem:
      | { type: "weight_out_of_range" }
      | { type: "measured_at_unacceptable"; measuredAt: RecordedAtProblem };
  }>(),
}) {}
