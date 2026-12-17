export const termsAgreementScreens = ["sign_in", "agreement_sheet"] as const;

export type TermsAgreementScreen = (typeof termsAgreementScreens)[number];
