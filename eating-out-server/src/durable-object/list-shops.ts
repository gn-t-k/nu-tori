import { asc } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

export type Shop = { id: number; name: string };

export const listShops = (db: CatalogDatabase): Shop[] =>
  db.select().from(catalogTables.shops).orderBy(asc(catalogTables.shops.id)).all();
