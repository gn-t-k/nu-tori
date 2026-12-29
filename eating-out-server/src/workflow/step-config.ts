export const stepConfig = {
  retries: { limit: 2, delay: "10 seconds", backoff: "constant" },
  timeout: "2 minutes",
} as const;
