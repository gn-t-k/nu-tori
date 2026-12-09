import { ErrorFactory } from "@praha/error-factory";

export class GoalSetupRequestMalformedError extends ErrorFactory({
  name: "GoalSetupRequestMalformedError",
  message: "目標の設定の要求の形が違う",
  fields: ErrorFactory.fields<{ issues: { path: string; code: string }[] }>(),
}) {}
