import { and, eq, isNull } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { type CurrentMenu, findCurrentMenu } from "./find-current-menu";
import { findLastCheck } from "./find-last-check";
import type { Shop } from "./list-shops";
import { readStoppableShop } from "./read-stoppable-shop";
import type { StopChecks } from "./read-stops";

const { checkConfirmations, checkFailures, checks, shops } = catalogTables;

export type StartedRecheck = { checkId: number; menuId: number; startedAt: number };

export type UnfinishedRecheck =
  | { state: "discarded" }
  | { state: "active"; shop: Shop; current: CurrentMenu };

// 値を消したあとの登録は、消した記録と同じ id になりうるので、始めた時刻まで照らす
export const findUnfinishedRecheck = (
  db: CatalogDatabase,
  { checkId, menuId, startedAt }: StartedRecheck,
  { stopChecks, passedHosts }: { stopChecks: StopChecks; passedHosts: readonly string[] },
): UnfinishedRecheck | undefined => {
  const shop = db
    .select({ id: shops.id, name: shops.name })
    .from(checks)
    .innerJoin(shops, eq(shops.id, checks.shopId))
    .leftJoin(checkConfirmations, eq(checkConfirmations.checkId, checks.id))
    .leftJoin(checkFailures, eq(checkFailures.checkId, checks.id))
    .where(
      and(
        eq(checks.id, checkId),
        eq(checks.startedAt, new Date(startedAt)),
        isNull(checkConfirmations.checkId),
        isNull(checkFailures.checkId),
      ),
    )
    .get();
  if (shop === undefined) return undefined;
  const current = findCurrentMenu(db, shop.id);
  const { names, domains } = readStoppableShop(db, shop);
  const isStopped = stopChecks.isShopStopped({ names, domains: [...domains, ...passedHosts] });
  const isSuperseded = findLastCheck(db, shop.id)?.id !== checkId || current?.menuId !== menuId;
  return current === undefined || isSuperseded || isStopped
    ? { state: "discarded" }
    : { state: "active", shop, current };
};
