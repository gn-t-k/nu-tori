import { ErrorFactory } from "@praha/error-factory";
import type { SubscriptionTransactionRejectionCode } from "./subscription-transaction-rejection-codes";

// 署名つきの取引・購入者のトークン・Apple の sub を持たせず、cause も付けない（#647 の「観測」）
export class SubscriptionTransactionReportFailedError extends ErrorFactory({
  name: "SubscriptionTransactionReportFailedError",
  message: "取引の知らせを断った",
  fields: ErrorFactory.fields<{
    code: SubscriptionTransactionRejectionCode;
  }>(),
}) {}
