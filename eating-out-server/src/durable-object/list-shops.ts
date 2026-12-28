import { asc, eq, inArray } from "drizzle-orm";
import type { Evidence } from "../domain/evidence";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { shopDomains, shops } = catalogTables;

export type Shop = { id: number; name: string };

export const listShops = (db: CatalogDatabase): Shop[] =>
  db.select().from(shops).orderBy(asc(shops.id)).all();

export const listShopsWithDomain = (db: CatalogDatabase, evidences: readonly Evidence[]): Shop[] =>
  db
    .selectDistinct({ id: shops.id, name: shops.name })
    .from(shops)
    .innerJoin(shopDomains, eq(shopDomains.shopId, shops.id))
    .where(inArray(shopDomains.evidence, evidences))
    .orderBy(asc(shops.id))
    .all();
