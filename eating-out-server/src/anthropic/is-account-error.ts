// 頼み方は決まっているので、invalid_request_error は、残高か、ワークスペースに決めた上限で断られたとみなす
export const isAccountError = (errorType: string): boolean => accountErrorTypes.has(errorType);

const accountErrorTypes: ReadonlySet<string> = new Set([
  "authentication_error",
  "billing_error",
  "permission_error",
  "invalid_request_error",
  "enforced_spend_limit_reached",
  "contract_spend_limit_reached",
]);
