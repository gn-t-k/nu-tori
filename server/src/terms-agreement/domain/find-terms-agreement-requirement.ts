import type { TermsAgreementStore } from "./terms-agreement-store";
import {
  currentTermsVersion,
  type TermsVersion,
  termsVersionsSatisfyingAgreement,
} from "./terms-version";

export const findTermsAgreementRequirement = (
  store: Pick<TermsAgreementStore, "hasAgreedToAnyOf">,
): { agreementRequired: boolean; termsVersion: TermsVersion } => ({
  agreementRequired: !store.hasAgreedToAnyOf(termsVersionsSatisfyingAgreement),
  termsVersion: currentTermsVersion,
});
