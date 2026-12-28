import { R } from "@praha/byethrow";
import type { SourceFailure } from "./domain/registration";
import { reportException } from "./observability/report-exception";

export const settleReaderCall = <Reading>(
  call: R.ResultAsync<Reading, SourceFailure>,
): R.ResultAsync<Reading, SourceFailure> =>
  call.catch((error: unknown) => {
    reportException("店のサイトを取って読む Worker が失敗した", error);
    return R.fail({ reason: "source_error", cause: { type: "source_reader" } });
  });
