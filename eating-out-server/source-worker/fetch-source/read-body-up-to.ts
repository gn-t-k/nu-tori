import { R } from "@praha/byethrow";
import type { SourceFailure } from "../../src/domain/registration";
import { toSourceFailure } from "./to-source-failure";

export type ReadBody = { bytes: Uint8Array; isWhole: boolean };

export const readBodyUpTo = (
  { body }: Response,
  maximumBytes: number,
): R.ResultAsync<ReadBody, SourceFailure> =>
  (body === null
    ? Promise.resolve({ bytes: new Uint8Array(), isWhole: true })
    : readChunks(body, maximumBytes)
  ).then(
    (read) => R.succeed(read),
    (error: unknown) => R.fail(toSourceFailure(error)),
  );

const readChunks = async (
  body: ReadableStream<Uint8Array>,
  maximumBytes: number,
): Promise<ReadBody> => {
  const chunks: Uint8Array[] = [];
  let length = 0;
  for await (const chunk of body) {
    const kept = chunk.subarray(0, maximumBytes - length);
    chunks.push(kept);
    length += kept.byteLength;
    if (kept.byteLength < chunk.byteLength)
      return { bytes: concat(chunks, length), isWhole: false };
  }
  return { bytes: concat(chunks, length), isWhole: true };
};

const concat = (chunks: readonly Uint8Array[], length: number): Uint8Array => {
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
};
