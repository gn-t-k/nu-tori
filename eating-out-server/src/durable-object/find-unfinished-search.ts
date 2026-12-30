import { and, eq, gt, isNull } from "drizzle-orm";
import type { ResearchKind } from "../domain/ai-purpose";
import { computeRunningSince } from "../domain/compute-running-since";
import type { Domain } from "../domain/parse-domain";
import { researchLimits } from "../domain/research-limits";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { findCurrentMenu } from "./find-current-menu";
import { listDomains } from "./list-domains";
import type { Shop } from "./list-shops";
import { readStoppableShop } from "./read-stoppable-shop";
import type { StopChecks } from "./read-stops";

const { searches, searchFindings, searchMisses, shops } = catalogTables;

// menuId は、始めたときの店の表。無かった店は null
export type StartedSearch = { searchId: number; menuId: number | null; startedAt: number };

export type ActiveSearch = {
  searchId: number;
  startedAt: Date;
  kind: ResearchKind;
  shop: Shop;
  domains: Domain[];
  stoppedDomains: string[];
};

export type SearchChecks = {
  stopChecks: StopChecks;
  passedHosts: readonly string[];
  isResearchEnabled: boolean;
};

// 値を消したあとの調べものは、消した記録と同じ id になりうるので、始めた時刻まで照らす。
// 時間切れの調べものは、別の調べものが始まりうるので、終わったものとみる
export const findUnfinishedSearch = (
  db: CatalogDatabase,
  { searchId, menuId, startedAt }: StartedSearch,
  { stopChecks, passedHosts, isResearchEnabled }: SearchChecks,
  now: Date,
): { state: "discarded" } | ({ state: "active" } & ActiveSearch) | undefined => {
  const shop = db
    .select({ id: shops.id, name: shops.name })
    .from(searches)
    .innerJoin(shops, eq(shops.id, searches.shopId))
    .leftJoin(searchFindings, eq(searchFindings.searchId, searches.id))
    .leftJoin(searchMisses, eq(searchMisses.searchId, searches.id))
    .where(
      and(
        eq(searches.id, searchId),
        eq(searches.startedAt, new Date(startedAt)),
        gt(searches.startedAt, computeRunningSince(now, researchLimits.runningMinutes)),
        isNull(searchFindings.searchId),
        isNull(searchMisses.searchId),
      ),
    )
    .get();
  if (shop === undefined) return undefined;
  const { names, domains } = readStoppableShop(db, shop);
  const isStopped = stopChecks.isShopStopped({ names, domains: [...domains, ...passedHosts] });
  const currentMenuId = findCurrentMenu(db, shop.id)?.menuId ?? null;
  return !isResearchEnabled || isStopped || currentMenuId !== menuId
    ? { state: "discarded" }
    : {
        state: "active",
        searchId,
        startedAt: new Date(startedAt),
        kind: menuId === null ? "first" : "again",
        shop,
        domains: listDomains(db, shop.id),
        stoppedDomains: stopChecks.stoppedDomains,
      };
};
