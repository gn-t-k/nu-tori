import { ErrorFactory } from "@praha/error-factory";

export class GoalSetupRequestRejectedError extends ErrorFactory({
  name: "GoalSetupRequestRejectedError",
  message: ({ reason }) => `目標の設定の要求を断った: ${reason}`,
  fields: ErrorFactory.fields<{ reason: GoalSetupRequestRejectionReason }>(),
}) {}

export type GoalSetupRequestRejectionReason =
  | "invalid_time_zone"
  | "body_data_out_of_range"
  | "deadline_out_of_range"
  | "weight_record_missing"
  | "body_data_missing";
