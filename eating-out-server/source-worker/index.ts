import { WorkerEntrypoint } from "cloudflare:workers";
import { R } from "@praha/byethrow";
import type { InferEnv, UnwrapConfig } from "cf/config";
import type { SourceFailure } from "../src/domain/registration";
import type config from "./cloudflare.config";
import type { SourceToRead } from "./fetch-source";
import { launchPageRenderer } from "./launch-page-renderer";
import { openPages } from "./open-pages";
import type { OpenedPage, PagesToOpen } from "./opened-page";
import { readSource, type SourceFingerprint, type SourceReading } from "./read-source";

type DeclaredEnv = InferEnv<UnwrapConfig<(typeof config)["worker"]>>;

export default class SourceReader extends WorkerEntrypoint<DeclaredEnv> {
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

  openPages(request: PagesToOpen): Promise<OpenedPage[]> {
    return openPages(request, () => launchPageRenderer(this.env.BROWSER, request.stoppedDomains));
  }
}
