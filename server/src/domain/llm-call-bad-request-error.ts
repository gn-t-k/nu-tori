import { ErrorFactory } from "@praha/error-factory";

// 提供元は、ワークスペースの月の支出の上限に当たったときも 400 を返す
export class LlmCallBadRequestError extends ErrorFactory({
  name: "LlmCallBadRequestError",
  message: "提供元が要求を受け付けなかった（400）",
  fields: ErrorFactory.fields<{ errorType: string }>(),
}) {}
