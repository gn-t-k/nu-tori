import { R } from "@praha/byethrow";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { parseDomain } from "../domain/parse-domain";
import { parseOfficialUrl } from "../domain/parse-official-url";
import type { SourceFailure, SourceRequest } from "../domain/registration";
import { readSource, type SourceReading } from "../source/read-source";
import { catalogTables } from "./catalog-tables";
import { createBackgroundRunner } from "./create-background-runner";
import type { CurrentMenu } from "./find-current-menu";
import { findLastCheck } from "./find-last-check";
import { listDomains } from "./list-domains";
import type { Shop } from "./list-shops";
import { readStoppableShop } from "./read-stoppable-shop";
import { readStopsSince, type StopChecks } from "./read-stops";

const { checkConfirmations, checkFailures, checks } = catalogTables;

export type RecheckTarget = {
  shop: Shop;
  current: CurrentMenu;
  stopChecks: StopChecks;
  startedAt: Date;
};

export type MenuRechecker = {
  isRunning: (shopId: number) => boolean;
  start: (target: RecheckTarget) => void;
};

export const createMenuRechecker = (ctx: DurableObjectState, env: Env): MenuRechecker => {
  const db = drizzle(ctx.storage);
  const runner = createBackgroundRunner<number>(ctx, maximumRunningRechecks);

  const recheck = async (
    checkId: number,
    { shop, current, stopChecks, startedAt }: RecheckTarget,
  ): Promise<void> => {
    const reading = await readSource(
      composeRequest(listDomains(db, shop.id), current.sourceUrl),
      (host) => stopChecks.isShopStopped({ names: [], domains: [host] }),
      env.PDF_READER,
    );
    const stopsSinceStart = await readStopsSince(env, startedAt);
    const { names, domains } = readStoppableShop(db, shop);
    const passedHosts = R.isSuccess(reading) ? reading.value.passedHosts : [];
    const isStopped = stopsSinceStart.isShopStopped({
      names,
      domains: [...domains, ...passedHosts],
    });
    const reason = findFailureReason(reading, current);
    if (isStopped || reason === "stopped" || findLastCheck(db, shop.id)?.id !== checkId) return;
    const now = new Date();
    if (reason === undefined) {
      const { menuId } = current;
      db.insert(checkConfirmations)
        .values({ checkId, shopId: shop.id, menuId, confirmedAt: now })
        .run();
    } else {
      db.insert(checkFailures).values({ checkId, reason, failedAt: now }).run();
    }
  };

  return {
    isRunning: runner.isRunning,
    start: (target) => {
      const { shop, current, startedAt } = target;
      runner.start(shop.id, () => {
        const { id: checkId } = db
          .insert(checks)
          .values({ shopId: shop.id, sourceUrl: current.sourceUrl, startedAt })
          .returning()
          .get();
        return recheck(checkId, target);
      });
    },
  };
};

const composeRequest = (
  domainTexts: readonly string[],
  sourceUrl: string,
): Pick<SourceRequest, "url" | "domains"> => {
  const [first, ...rest] = domainTexts.flatMap((text) => parseDomain(text) ?? []);
  const url = first && parseOfficialUrl(sourceUrl, { domains: [first, ...rest] });
  if (first === undefined || url === undefined) {
    throw new Error("今の表の URL が、店の公式のドメインの中に無い");
  }
  return { url, domains: [first, ...rest] };
};

const findFailureReason = (
  reading: R.Result<SourceReading, SourceFailure>,
  { contentHash }: CurrentMenu,
): SourceFailure["reason"] | "content_changed" | undefined => {
  if (R.isFailure(reading)) return reading.error.reason;
  return reading.value.contentHash === contentHash ? undefined : "content_changed";
};

const maximumRunningRechecks = 3;
