export const decodeHtml = (bytes: Uint8Array, contentType: string): string => {
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  const label =
    findCharset(contentType) ?? findCharset(/<meta[^>]*charset[^>]*>/iu.exec(head)?.[0] ?? "");
  return createDecoder(label)?.decode(bytes) ?? decodeUndeclared(bytes);
};

const findCharset = (text: string): string | undefined =>
  /charset\s*=\s*["']?\s*([\w:-]+)/iu.exec(text)?.[1];

const createDecoder = (label: string | undefined): TextDecoder | undefined => {
  if (label === undefined) return undefined;
  try {
    return new TextDecoder(label);
  } catch {
    return undefined;
  }
};

// EUC-JP の文字は Shift_JIS としても読めてしまうので、EUC-JP を先に試す
const decodeUndeclared = (bytes: Uint8Array): string => {
  const text = new TextDecoder().decode(bytes);
  if (countUndecoded(text) === 0) return text;
  const others = ["euc-jp", "shift_jis"].map((label) => new TextDecoder(label).decode(bytes));
  return others.reduce(
    (best, other) => (countUndecoded(other) < countUndecoded(best) ? other : best),
    text,
  );
};

const countUndecoded = (text: string): number => text.split("\uFFFD").length - 1;
