import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import type { RecordId } from "../../domain/record-id";
import type { TermsAgreementStore } from "./terms-agreement-store";
import { isTermsVersion } from "./terms-version";

export const agreeToTerms = (
  store: Pick<TermsAgreementStore, "exists" | "insert">,
  request: { requestId: RecordId; termsVersion: string },
  agreedAt: Date,
): R.Result<void, TermsVersionUnknownError> => {
  const { requestId, termsVersion } = request;
  if (!isTermsVersion(termsVersion)) {
    return R.fail(new TermsVersionUnknownError());
  }
  if (!store.exists(requestId)) {
    store.insert({ id: requestId, termsVersion, agreementScreen: "agreement_sheet", agreedAt });
  }
  return R.succeed();
};

export class TermsVersionUnknownError extends ErrorFactory({
  name: "TermsVersionUnknownError",
  message: "知らない規約の版に同意しようとした",
}) {}
