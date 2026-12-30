import { APIError } from "@anthropic-ai/sdk";
import type { RecordUsage } from "../../domain/menu-researcher";
import { readErrorType } from "../read-error-type";

// 状態コードの無い失敗（時間切れ、切断、答えの途中の失敗）は、どれだけ使ったか分からないので、見積もりを費用に残す
export const settleFailedCall = async (error: unknown, record: RecordUsage): Promise<string> => {
  if (!(error instanceof APIError)) throw error;
  if (error.status !== undefined) await record(nothingUsed);
  return readErrorType(error);
};

const nothingUsed = {
  inputTokens: 0,
  cacheReadInputTokens: 0,
  cacheCreationInputTokens: 0,
  outputTokens: 0,
  webSearchCount: 0,
};
