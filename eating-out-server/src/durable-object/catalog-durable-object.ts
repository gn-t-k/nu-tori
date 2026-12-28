import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { DurableObject } from "cloudflare:workers";
import { isHitByStop } from "../domain/is-hit-by-stop";
import { isShopName } from "../domain/is-shop-name";
import { normalizeName } from "../domain/normalize-name";
import type { SearchAnswer, SearchQuery } from "../domain/search-answer";
import type { StopTarget } from "../domain/stop-target";
import { answerFromCatalog } from "./answer-from-catalog";
import { applyDurableObjectMigrations } from "./apply-durable-object-migrations";
import { catalogMigrations } from "./catalog-migrations";
import { catalogTables } from "./catalog-tables";
import { listShops } from "./list-shops";
import { readStoppableShop } from "./read-stoppable-shop";
import { readStops } from "./read-stops";

const { checks, menus, searches } = catalogTables;

export class CatalogDurableObject extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    applyDurableObjectMigrations(ctx.storage, catalogMigrations);
  }

  async search(query: SearchQuery): Promise<SearchAnswer> {
    if (!isShopName(query.shop)) {
      return { answer: "failed", reason: "invalid_shop", retryAfterSeconds: null };
    }
    const stopChecks = await readStops(this.env);
    return answerFromCatalog(drizzle(this.ctx.storage), query, stopChecks, new Date());
  }

  listAffectedShops(target: StopTarget): string[] {
    const db = drizzle(this.ctx.storage);
    return listShops(db)
      .filter((shop) => isHitByStop(target, readStoppableShop(db, shop)))
      .map(({ name }) => name);
  }

  eraseShopValues(name: string): boolean {
    const db = drizzle(this.ctx.storage);
    return this.ctx.storage.transactionSync(
      () =>
        listShops(db)
          .filter((shop) => normalizeName(shop.name) === normalizeName(name))
          .flatMap(({ id }) =>
            [checks, searches, menus].flatMap((table) =>
              db.delete(table).where(eq(table.shopId, id)).returning({ id: table.id }).all(),
            ),
          ).length > 0,
    );
  }
}
