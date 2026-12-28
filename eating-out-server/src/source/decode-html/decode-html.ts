export const decodeHtml = (bytes: Uint8Array, contentType: string): string => {
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  const label =
    findCharset(contentType) ?? findCharset(/<meta[^>]*charset[^>]*>/iu.exec(head)?.[0] ?? "");
  return createDecoder(label).decode(bytes);
};

const findCharset = (text: string): string | undefined =>
  /charset\s*=\s*["']?\s*([\w:-]+)/iu.exec(text)?.[1];

const createDecoder = (label = "utf-8"): TextDecoder => {
  try {
    return new TextDecoder(label);
  } catch {
    return new TextDecoder();
  }
};
