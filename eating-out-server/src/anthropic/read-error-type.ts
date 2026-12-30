import { APIConnectionError, type APIError, APIUserAbortError } from "@anthropic-ai/sdk";
import { isAccountError } from "./is-account-error";

export const readErrorType = (error: InstanceType<typeof APIError>): string => {
  if (error instanceof APIUserAbortError) return "aborted";
  if (error instanceof APIConnectionError) return "connection_error";
  if (error.errorCode !== null && isAccountError(error.errorCode)) return error.errorCode;
  return error.type ?? `http_${error.status}`;
};
