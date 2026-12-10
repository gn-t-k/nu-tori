import { generateRecordId } from "../../domain/record-id";
import type { TermsAgreementStore } from "./terms-agreement-store";
import { isTermsVersion } from "./terms-version";

export const recordSignInTermsAgreement = (
  store: Pick<TermsAgreementStore, "hasAgreedToAnyOf" | "insert">,
  signIn: { agreedTermsVersion: string | undefined; signedInAt: Date },
): void => {
  const { agreedTermsVersion, signedInAt } = signIn;
  if (agreedTermsVersion === undefined || !isTermsVersion(agreedTermsVersion)) {
    return;
  }
  if (store.hasAgreedToAnyOf([agreedTermsVersion])) {
    return;
  }
  store.insert({
    id: generateRecordId(),
    termsVersion: agreedTermsVersion,
    agreementScreen: "sign_in",
    agreedAt: signedInAt,
  });
};
