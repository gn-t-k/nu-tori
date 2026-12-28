import type { SourceFailure } from "../../src/domain/registration";

export const toSourceFailure = (error: unknown): SourceFailure => ({
  reason: "source_error",
  cause: { type: isTimeout(error) ? "timeout" : "network" },
});

const isTimeout = (error: unknown): boolean =>
  error instanceof Error && error.name === "TimeoutError";
