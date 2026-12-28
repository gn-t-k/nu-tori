import { R } from "@praha/byethrow";
import type { SourceFailure } from "./domain/registration";

export const settleReaderCall = <Reading>(
  call: R.ResultAsync<Reading, SourceFailure>,
): R.ResultAsync<Reading, SourceFailure> =>
  call.catch((error: unknown) => {
    console.error("店のサイトを取って読む Worker が失敗した", error);
    return R.fail({ reason: "source_error", cause: { type: "source_reader" } });
  });
