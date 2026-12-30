import { isAccountError } from "../anthropic/is-account-error";
import { reportProblem } from "../observability/report-problem";

export const reportFailedAnswer = (errorType: string): void => {
  console.error("表の調べもので、AI の答えを使えなかった", errorType);
  if (isAccountError(errorType)) reportProblem("EatingOutAiAccountRefused");
};
