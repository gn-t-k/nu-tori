import type { StackFrame } from "@sentry/cloudflare";

// 例外の文の中にも「at 名前 (場所)」の形の行がありうるので、文より後ろだけを読む
export const listPlaces = (error: unknown): StackFrame[] => {
  if (!(error instanceof Error) || error.stack === undefined) return [];
  const messageStart = error.stack.indexOf(error.message);
  if (messageStart === -1) return [];
  return error.stack
    .slice(messageStart + error.message.length)
    .split("\n")
    .flatMap(readPlace);
};

const readPlace = (line: string): StackFrame[] => {
  const place = placePattern.exec(line)?.groups;
  if (place === undefined) return [];
  const { name = "", filename = "", lineno, colno } = place;
  return [
    {
      filename,
      function: isCode(name) ? name : "?",
      lineno: Number(lineno),
      colno: Number(colno),
    },
  ];
};

const placePattern =
  /^ +at (?:async )?(?:(?<name>.+) \()?(?:file:\/\/)?(?<filename>\/?[\w@.+/-]+\.[cm]?[jt]s):(?<lineno>\d+):(?<colno>\d+)\)?$/u;

const isCode = (text: string): boolean => /^[\w$.<>#[\] ]{1,200}$/u.test(text);
