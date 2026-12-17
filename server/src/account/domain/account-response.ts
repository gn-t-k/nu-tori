import type { UsageEvent } from "../../domain/usage-event";

export type AccountResponse<Result> = {
  result: Result;
  usageEvents: UsageEvent[];
};

export type LoggedAccountResponse<Result> = AccountResponse<Result> & {
  requestLog: AccountRequestLog;
};

export type AccountRequestLog = {
  reviewedWeekCount: number | undefined;
};
