import { ErrorFactory } from "@praha/error-factory";

// HTTP 400。ワークスペースの月の支出の上限に当たったときも 400 で、直らない 400 と見分けない
export class LlmCallBadRequestError extends ErrorFactory({
  name: "LlmCallBadRequestError",
  message: "提供元が要求を受け付けなかった（400）",
  fields: ErrorFactory.fields<{ errorType: string }>(),
}) {}
