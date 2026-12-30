import { match } from "ts-pattern";
import type { BackgroundOutcome } from "../domain/background-outcome";
import { createSiteExplorer } from "../domain/create-site-explorer";
import type { MenuResearcher } from "../domain/menu-researcher";
import { toDayInJapan } from "../domain/to-day-in-japan";
import type { StartedSearch } from "../durable-object/find-unfinished-search";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";
import { createCallPermitter } from "./create-call-permitter";
import { openMenuPages } from "./open-menu-pages";
import { reportFailedAnswer } from "./report-failed-answer";

// 数は、読むページの束の数
export const findMenuPages = async (
  env: Env,
  started: StartedSearch,
  { researcher, signal }: { researcher: MenuResearcher; signal: AbortSignal },
): Promise<BackgroundOutcome | number> => {
  const begun = await getCatalogDurableObject(env).beginSearch(started);
  if (begun === undefined) return "settled";
  if (begun.batchCount !== undefined) return begun.batchCount;
  const { shop, stoppedDomains } = begun;
  const passedHosts = new Set<string>();
  const explorer = createSiteExplorer(shop.domains, async (urls) => {
    const { domains } = shop;
    const pages = await openMenuPages(env.SOURCE_READER, {
      urls,
      domains,
      stoppedDomains,
      isRendered: true,
    });
    for (const page of pages) {
      if (page.result === "opened") for (const host of page.passedHosts) passedHosts.add(host);
    }
    return pages;
  });
  const answer = await researcher.findPages(
    { shop, today: toDayInJapan(new Date()), explorer },
    createCallPermitter(env, started, { activity: "find", model: researcher.model, signal }),
    signal,
  );
  return match(answer)
    .returnType<Promise<BackgroundOutcome | number>>()
    .with({ result: "stopped" }, async () => "settled")
    .with({ result: "failed" }, { result: "unusable" }, async ({ errorType }) => {
      reportFailedAnswer(errorType);
      return "failed";
    })
    .with({ result: "answered" }, async () => {
      const finding = explorer.readFinding();
      if (finding === undefined) return "failed";
      const batchCount = await getCatalogDurableObject(env).saveSearchFinding(started, finding, [
        ...passedHosts,
      ]);
      return batchCount === undefined || batchCount === 0 ? "settled" : batchCount;
    })
    .exhaustive();
};
