import { R } from "@praha/byethrow";
import type { BackgroundOutcome } from "../domain/background-outcome";
import type { MenuResearcher } from "../domain/menu-researcher";
import type { StartedSearch } from "../durable-object/find-unfinished-search";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";
import { createCallPermitter } from "./create-call-permitter";
import { openMenuPages } from "./open-menu-pages";
import { readOpenedPages } from "./read-opened-pages";
import { reportFailedAnswer } from "./report-failed-answer";

// 長く待つあいだに Durable Object が動き直すと、前に得たものからは呼べないので、呼ぶたびに得る
export const readMenuPages = async (
  env: Env,
  started: StartedSearch,
  { batch, researcher, signal }: { batch: number; researcher: MenuResearcher; signal: AbortSignal },
): Promise<BackgroundOutcome> => {
  const begun = await getCatalogDurableObject(env).beginReading(started, batch);
  if (begun === undefined || begun.pages.length === 0) return "settled";
  const { shop, stoppedDomains, pages } = begun;
  const opened = await openMenuPages(env.SOURCE_READER, {
    urls: pages.map(({ url }) => url),
    domains: shop.domains,
    stoppedDomains,
    isRendered: false,
  });
  const permitCall = createCallPermitter(env, started, {
    activity: "read",
    model: researcher.model,
    signal,
  });
  const answer = await readOpenedPages(
    pages.flatMap(({ position }, index) => {
      const page = opened[index];
      return page === undefined ? [] : [{ position, page }];
    }),
    {
      readRows: (request) =>
        researcher.readRows({ shopName: shop.name, ...request }, permitCall, signal),
      now: new Date(),
    },
  );
  if (R.isSuccess(answer)) {
    const passedHosts = opened.flatMap((page) =>
      page.result === "opened" ? page.passedHosts : [],
    );
    await getCatalogDurableObject(env).savePageReadings(started, answer.value, [
      ...new Set(passedHosts),
    ]);
    return "settled";
  }
  if (answer.error.result === "stopped") return "settled";
  reportFailedAnswer(answer.error.errorType);
  // 並べて読んでいるほかの束が、AI を呼び続けないように、すぐ終わらせる
  await getCatalogDurableObject(env).recordSearchFailure(started);
  return "failed";
};
