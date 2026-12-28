import { and, eq, inArray } from "drizzle-orm";
import { type Evidence, evidences } from "../domain/evidence";
import type { Domain } from "../domain/parse-domain";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { shopDomains } = catalogTables;

export const listDomains = (
  db: CatalogDatabase,
  shopId: number,
  domainEvidences: readonly Evidence[] = evidences,
): Domain[] =>
  db
    .select({ domain: shopDomains.domain })
    .from(shopDomains)
    .where(and(eq(shopDomains.shopId, shopId), inArray(shopDomains.evidence, domainEvidences)))
    .all()
    .map(({ domain }) => domain);
