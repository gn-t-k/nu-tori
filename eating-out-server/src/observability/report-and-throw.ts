import { reportException } from "./report-exception";

export const reportAndThrow =
  (label: string) =>
  (error: unknown): never => {
    if (!isReported(error)) reportException(label, error);
    throw new Error(reportedMessage);
  };

export const isReported = (error: unknown): boolean =>
  error instanceof Error && error.message === reportedMessage;

const reportedMessage = "例外が起き、もとの例外は知らせてある";
