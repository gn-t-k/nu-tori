import { captureException } from "@sentry/cloudflare";
import { listPlaces } from "./list-places";

export const reportException = (label: string, error: unknown): void => {
  console.error(label, {
    type: error instanceof Error ? error.name : typeof error,
    sqliteCode:
      error instanceof Error ? error.message.match(/SQLITE_[A-Z_]+/gu)?.at(-1) : undefined,
    places: listPlaces(error).map(
      ({ function: name, filename, lineno, colno }) => `${name} (${filename}:${lineno}:${colno})`,
    ),
  });
  captureException(error);
};
