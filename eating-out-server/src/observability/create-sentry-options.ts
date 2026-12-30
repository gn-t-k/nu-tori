import type { CloudflareOptions, ErrorEvent, EventHint } from "@sentry/cloudflare";
import { listPlaces } from "./list-places";
import { isReported } from "./report-and-throw";

// 既定の10段は、SDK が SQL の呼び出しを包む分だけで埋まり、こちらの関数が載らない
Error.stackTraceLimit = 50;

// bindings.secret() で宣言すると、値が置かれていないときにデプロイが失敗する
type SentryEnv = Pick<Env, "SENTRY_ENVIRONMENT"> & { SENTRY_DSN?: string };

export const createSentryOptions = (env: SentryEnv) =>
  ({
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT,
    defaultIntegrations: false,
    // SDK は、Workflow の段から投げた例外も自分で送る
    beforeSend: (event, { originalException }) =>
      isReported(originalException)
        ? null
        : {
            ...keepTypeAndPlace(event, originalException),
            environment: env.SENTRY_ENVIRONMENT,
            tags: { service },
            fingerprint: ["{{ default }}", env.SENTRY_ENVIRONMENT, service],
          },
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
    },
  }) satisfies CloudflareOptions;

const service = "eating-out";

const keepTypeAndPlace = (
  { event_id = "", timestamp = 0, platform = "javascript", exception }: ErrorEvent,
  originalException: EventHint["originalException"],
): ErrorEvent => ({
  type: undefined,
  event_id,
  timestamp,
  platform,
  exception: {
    values: (exception?.values ?? []).map(({ type = "" }) => ({
      type: isIdentifier(type) ? type : "Error",
      stacktrace: { frames: listPlaces(originalException).toReversed() },
    })),
  },
});

const isIdentifier = (text: string): boolean => /^\w{1,80}$/u.test(text);
