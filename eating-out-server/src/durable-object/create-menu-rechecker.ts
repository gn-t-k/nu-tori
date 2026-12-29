import { drizzle } from "drizzle-orm/durable-sqlite";
import { maximumRunning } from "../domain/maximum-running";
import { catalogTables } from "./catalog-tables";
import type { CurrentMenu } from "./find-current-menu";
import { listRunningShopIds } from "./list-running-shop-ids";
import { startWorkflow } from "./start-workflow";

const { checks } = catalogTables;

export type RecheckTarget = { shopId: number; current: CurrentMenu };

export type MenuRechecker = {
  isRunning: (shopId: number, now: Date) => boolean;
  start: (target: RecheckTarget, now: Date) => void;
};

export const createMenuRechecker = (ctx: DurableObjectState, env: Env): MenuRechecker => {
  const db = drizzle(ctx.storage);
  return {
    isRunning: (shopId, now) => listRunningShopIds(db, now).includes(shopId),
    start: ({ shopId, current: { menuId, sourceUrl } }, now) => {
      const runningShopIds = listRunningShopIds(db, now);
      if (runningShopIds.includes(shopId)) return;
      if (runningShopIds.length >= maximumRunning.rechecks) return;
      const { id: checkId } = db
        .insert(checks)
        .values({ shopId, sourceUrl, startedAt: now })
        .returning()
        .get();
      startWorkflow(ctx, env.RECHECK_MENU, { checkId, menuId, startedAt: now.getTime() });
    },
  };
};
