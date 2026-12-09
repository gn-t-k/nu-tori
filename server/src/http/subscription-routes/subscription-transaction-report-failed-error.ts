import { ErrorFactory } from "@praha/error-factory";
import type { SubscriptionTransactionRejectionCode } from "./subscription-transaction-rejection-codes";

export class SubscriptionTransactionReportFailedError extends ErrorFactory({
  name: "SubscriptionTransactionReportFailedError",
  message: "取引の知らせを断った",
  fields: ErrorFactory.fields<{
    code: SubscriptionTransactionRejectionCode;
  }>(),
}) {}
