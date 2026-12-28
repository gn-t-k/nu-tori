import { desc, eq } from "drizzle-orm";
import type { StoppableShop } from "../domain/is-hit-by-stop";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { findCurrentMenu } from "./find-current-menu";
import type { Shop } from "./list-shops";

const { checks, shopDomains } = catalogTables;

// 最後の確かめが別の URL で失敗していても、返している値を取ったサイトの停止に当たるよう、今の表の URL も見る
export const readStoppableShop = (db: CatalogDatabase, shop: Shop): StoppableShop => {
  const domains = db
    .select({ domain: shopDomains.domain })
    .from(shopDomains)
    .where(eq(shopDomains.shopId, shop.id))
    .all()
    .map(({ domain }) => domain);
  const lastCheck = db
    .select({ sourceUrl: checks.sourceUrl })
    .from(checks)
    .where(eq(checks.shopId, shop.id))
    .orderBy(desc(checks.startedAt), desc(checks.id))
    .limit(1)
    .get();
  const sources = [lastCheck, findCurrentMenu(db, shop.id)].flatMap((source) =>
    source === undefined ? [] : [new URL(source.sourceUrl).hostname],
  );
  return { name: shop.name, domains: [...domains, ...sources] };
};
