import type { ImageMediaType } from "../opened-page";
import { toHex } from "../to-hex";

export const readImageMediaType = (body: Uint8Array): ImageMediaType | undefined => {
  const head = toHex(body.subarray(0, 12));
  return signatures.find(({ pattern }) => pattern.test(head))?.mediaType;
};

const signatures: { pattern: RegExp; mediaType: ImageMediaType }[] = [
  { pattern: /^ffd8ff/u, mediaType: "image/jpeg" },
  { pattern: /^89504e47/u, mediaType: "image/png" },
  { pattern: /^47494638/u, mediaType: "image/gif" },
  { pattern: /^52494646.{8}57454250/u, mediaType: "image/webp" },
];
