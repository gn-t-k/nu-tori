const termsVersions = ["1"] as const;

export type TermsVersion = (typeof termsVersions)[number];

export const currentTermsVersion: TermsVersion = "1";

const reconsentRequiredFromVersion: TermsVersion = "1";

export const isTermsVersion = (value: string): value is TermsVersion =>
  termsVersions.some((version) => version === value);

export const termsVersionsSatisfyingAgreement: readonly TermsVersion[] = termsVersions.slice(
  termsVersions.indexOf(reconsentRequiredFromVersion),
);
