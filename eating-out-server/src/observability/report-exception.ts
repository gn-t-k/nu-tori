import { captureException } from "@sentry/cloudflare";

export const reportException = (label: string, error: unknown): void => {
  console.error(label, error instanceof Error ? error.name : typeof error);
  captureException(error);
};
