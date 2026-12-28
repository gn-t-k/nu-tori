import { WorkerEntrypoint } from "cloudflare:workers";
import { R } from "@praha/byethrow";
import type { SourceFailure } from "../src/domain/registration";
import type { SourceToRead } from "./fetch-source";
import { readSource, type SourceFingerprint, type SourceReading } from "./read-source";

export default class SourceReader extends WorkerEntrypoint {
  // Cloudflare は、fetch などのハンドラを1つも持たない Worker のデプロイを断る（10068）
  override fetch(): Response {
    return new Response(null, { status: 404 });
  }

  read(source: SourceToRead): R.ResultAsync<SourceReading, SourceFailure> {
    return readSource(source);
  }

  // 大きな表の行の全部は、RPC の上限（32MiB）を超え、値のデータベースのメモリも圧迫するので、確かめ直しには指紋だけを返す
  readFingerprint(source: SourceToRead): R.ResultAsync<SourceFingerprint, SourceFailure> {
    return R.pipe(
      readSource(source),
      R.map(({ contentHash, passedHosts }) => ({ contentHash, passedHosts })),
    );
  }
}
