import { env, runInDurableObject } from "cloudflare:test";
import { drizzle } from "drizzle-orm/durable-sqlite";
import type { CheckFailureReason } from "../domain/check-failure-reason";
import type { FailureReason } from "../domain/failure-reason";
import type { Nutrition } from "../domain/search-answer";
import { normalizeName } from "../domain/normalize-name";
import { catalogTables } from "../durable-object/catalog-tables";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";
import { createSource } from "./create-source";

export type SeedMenu = {
  readAt: string;
  url?: string;
  isRetracted?: boolean;
  items: { name: string; section?: string; sizes: SeedSize[] }[];
  rejectedSizes?: { name: string; size: string | null }[];
};

type SeedSize = {
  size: string | null;
  kcal: number;
  others?: [number, number, number, number];
  nutrients?: Nutrition["others"];
};

export type SeedShop = {
  name: string;
  domains?: string[];
  calledNames?: string[];
  menus?: SeedMenu[];
  failures?: { reason: CheckFailureReason; failedAt: string }[];
  misses?: { reason: FailureReason; missedAt: string }[];
};

export const seedShop = (shop: SeedShop): Promise<void> =>
  runInDurableObject(getCatalogDurableObject(env), (_, state) => {
    const db = drizzle(state.storage);
    const learnedAt = new Date("2026-01-01T00:00:00Z");
    const { id: shopId } = db
      .insert(catalogTables.shops)
      .values({ name: shop.name })
      .returning()
      .get();
    for (const text of shop.domains ?? []) {
      const [domain] = createSource(`https://${text}/`).domains;
      db.insert(catalogTables.shopDomains)
        .values({ shopId, domain, evidence: "developer", learnedAt })
        .run();
    }
    for (const name of shop.calledNames ?? []) {
      db.insert(catalogTables.shopNames)
        .values({ nameKey: normalizeName(name), shopId, evidence: "developer", learnedAt })
        .run();
    }
    for (const menu of shop.menus ?? []) seedMenu(db, shopId, menu);
    for (const { reason, failedAt } of shop.failures ?? []) {
      const checkId = seedCheck(db, shopId, "https://test.example/menu", failedAt);
      db.insert(catalogTables.checkFailures)
        .values({ checkId, reason, failedAt: new Date(failedAt) })
        .run();
    }
    for (const { reason, missedAt } of shop.misses ?? []) {
      const { id: searchId } = db
        .insert(catalogTables.searches)
        .values({ shopId, startedAt: new Date(missedAt) })
        .returning()
        .get();
      db.insert(catalogTables.searchPickups)
        .values({ searchId, pickedUpAt: new Date(missedAt) })
        .run();
      db.insert(catalogTables.searchMisses)
        .values({ searchId, reason, missedAt: new Date(missedAt) })
        .run();
    }
  });

type Database = ReturnType<typeof drizzle>;

const seedMenu = (db: Database, shopId: number, menu: SeedMenu): void => {
  const readAt = new Date(menu.readAt);
  const { id: menuId } = db
    .insert(catalogTables.menus)
    .values({ shopId, contentHash: menu.readAt, readAt })
    .returning()
    .get();
  for (const [position, item] of menu.items.entries()) {
    const { id: menuItemId } = db
      .insert(catalogTables.menuItems)
      .values({ menuId, position, section: item.section ?? null, name: item.name })
      .returning()
      .get();
    for (const [sizePosition, size] of item.sizes.entries()) {
      const [proteinG = null, fatG = null, carbohydrateG = null, saltG = null] = size.others ?? [];
      const { id: menuItemSizeId } = db
        .insert(catalogTables.menuItemSizes)
        .values({
          menuItemId,
          position: sizePosition,
          size: size.size,
          energyKcal: size.kcal,
          proteinG,
          fatG,
          carbohydrateG,
          saltG,
        })
        .returning()
        .get();
      for (const nutrient of size.nutrients ?? []) {
        db.insert(catalogTables.menuItemSizeNutrients)
          .values({ menuItemSizeId, ...nutrient })
          .run();
      }
    }
  }
  for (const rejected of menu.rejectedSizes ?? []) {
    db.insert(catalogTables.menuRejectedSizes)
      .values({ menuId, ...rejected, reason: "numbers_not_on_line" })
      .run();
  }
  const checkId = seedCheck(db, shopId, menu.url ?? "https://test.example/menu", menu.readAt);
  db.insert(catalogTables.checkConfirmations)
    .values({ checkId, shopId, menuId, confirmedAt: readAt })
    .run();
  if (menu.isRetracted) {
    db.insert(catalogTables.menuRetractions).values({ menuId, retractedAt: readAt }).run();
  }
};

const seedCheck = (db: Database, shopId: number, sourceUrl: string, startedAt: string): number =>
  db
    .insert(catalogTables.checks)
    .values({ shopId, sourceUrl: createSource(sourceUrl).url, startedAt: new Date(startedAt) })
    .returning()
    .get().id;
