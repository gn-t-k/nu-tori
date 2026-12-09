import type { FC } from "hono/jsx";
import { match } from "ts-pattern";

export type SitePage = {
  // 書き出す先。末尾のスラッシュ無しは <パス>.html に、末尾のスラッシュ付きは <パス>/index.html に書き出す
  outputPath: string;
  title: string;
  description: string;
  Content: FC;
} & SitePageKind;

export const canonicalPathOf = (page: SitePage): string | undefined =>
  match(page)
    .with({ kind: "public" }, ({ outputPath }) => outputPath)
    .with({ kind: "indexed" }, ({ outputPath }) => outputPath)
    .with({ kind: "landing" }, () => "/")
    .with({ kind: "unindexed" }, () => undefined)
    .exhaustive();

type SitePageKind =
  | { kind: "public"; footerLabel: string }
  | { kind: "indexed" }
  | { kind: "landing" }
  | { kind: "unindexed" };
