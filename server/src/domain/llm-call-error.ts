import { ErrorFactory } from "@praha/error-factory";

export class LlmCallError extends ErrorFactory({
  name: "LlmCallError",
  message: "提供元の呼び出しが失敗した",
  fields: ErrorFactory.fields<{ errorType: string }>(),
}) {}
