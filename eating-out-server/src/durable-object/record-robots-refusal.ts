import type { OfficialUrl } from "../domain/parse-official-url";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { findCurrentMenu } from "./find-current-menu";
import { findShops } from "./find-shops";

const { checkFailures, checks } = catalogTables;

export type RobotsRefusal = { shop: string; url: OfficialUrl; startedAt: Date };

// 返している表と違う URL への断りは記録しない。記録すると、断られていない今の表の値まで返らなくなる
export const recordRobotsRefusal = (
  db: CatalogDatabase,
  { shop, url, startedAt }: RobotsRefusal,
  failedAt: Date,
): void => {
  const refusedShops = findShops(db, shop, ["developer"]).filter(
    ({ id }) => findCurrentMenu(db, id)?.sourceUrl === url,
  );
  for (const { id: shopId } of refusedShops) {
    const { id: checkId } = db
      .insert(checks)
      .values({ shopId, sourceUrl: url, startedAt })
      .returning()
      .get();
    db.insert(checkFailures).values({ checkId, reason: "robots_disallowed", failedAt }).run();
  }
};
