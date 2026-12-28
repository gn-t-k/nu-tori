import type { CloudflareOptions, ErrorEvent, StackFrame } from "@sentry/cloudflare";

// 既定の10段は、SDK が SQL の呼び出しを包む分だけで埋まり、こちらの関数が載らない
Error.stackTraceLimit = 50;

// bindings.secret() で宣言すると、値が置かれていないときにデプロイが失敗する
type SentryEnv = Pick<Env, "SENTRY_ENVIRONMENT"> & { SENTRY_DSN?: string };

export const createSentryOptions = (env: SentryEnv) =>
  ({
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT,
    defaultIntegrations: false,
    beforeSend: (event) => ({
      ...keepTypeAndPlace(event),
      environment: env.SENTRY_ENVIRONMENT,
      tags: { service },
      fingerprint: ["{{ default }}", env.SENTRY_ENVIRONMENT, service],
    }),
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

type ExceptionValue = NonNullable<NonNullable<ErrorEvent["exception"]>["values"]>[number];

const keepTypeAndPlace = ({
  event_id = "",
  timestamp = 0,
  platform = "javascript",
  exception,
}: ErrorEvent): ErrorEvent => ({
  type: undefined,
  event_id,
  timestamp,
  platform,
  exception: { values: (exception?.values ?? []).map(keepException) },
});

const keepException = ({ type = "", stacktrace }: ExceptionValue): ExceptionValue => ({
  type: isIdentifier(type) ? type : "Error",
  stacktrace: { frames: (stacktrace?.frames ?? []).filter(isBundledPlace).map(keepPlace) },
});

// SDK は、例外の文の中の「at 名前 (場所)」の形の行も、呼び出しの場所として読む
const isBundledPlace = ({ filename = "" }: StackFrame): boolean =>
  /^(?:file:\/\/\/|\/)?[\w@.+/-]+\.[cm]?[jt]s$/u.test(filename);

const keepPlace = ({
  filename = "",
  function: name = "",
  lineno = 0,
  colno = 0,
}: StackFrame): StackFrame => ({
  filename,
  function: isCode(name) ? name : "?",
  lineno,
  colno,
});

const isIdentifier = (text: string): boolean => /^\w{1,80}$/u.test(text);
const isCode = (text: string): boolean => /^[\w$.<>#[\] ]{1,200}$/u.test(text);
