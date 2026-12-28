import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { DurableObject } from "cloudflare:workers";
import { computeRetryAfterSeconds } from "../domain/compute-retry-after-seconds";
import { isHitByStop } from "../domain/is-hit-by-stop";
import { isShopName } from "../domain/is-shop-name";
import type { SearchAnswer, SearchQuery } from "../domain/search-answer";
import type { StopTarget } from "../domain/stop-target";
import { answerFromShop } from "./answer-from-shop";
import { applyDurableObjectMigrations } from "./apply-durable-object-migrations";
import type { CatalogDatabase } from "./catalog-database";
import { catalogMigrations } from "./catalog-migrations";
import { catalogTables } from "./catalog-tables";
import { findShop } from "./find-shop";
import { listShops, type Shop } from "./list-shops";
import { readStoppableShop } from "./read-stoppable-shop";
import { readStops } from "./read-stops";

const { checks, menus, searches } = catalogTables;

export class CatalogDurableObject extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    applyDurableObjectMigrations(ctx.storage, catalogMigrations);
  }

  async search({ shop: words, item }: SearchQuery): Promise<SearchAnswer> {
    if (!isShopName(words)) {
      return { answer: "failed", reason: "invalid_shop", retryAfterSeconds: null };
    }
    const isStopped = await readStops(this.env);
    if (isStopped()) return { answer: "not_found", reason: "stopped", retryAfterSeconds: null };

    // ここから先は待たないので、停止を見たあとに、消された値や別の時点の値が混じらない
    const db = drizzle(this.ctx.storage);
    const now = new Date();
    const shop = findShop(db, words);
    if (shop === undefined) {
      const reason = "unknown_shop";
      const failure = { reason, consecutiveCount: 1, failedAt: now } as const;
      return {
        answer: "not_found",
        reason,
        retryAfterSeconds: computeRetryAfterSeconds(failure, now),
      };
    }
    if (isStopped(readStoppableShop(db, shop))) {
      return { answer: "not_found", reason: "stopped", shop: shop.name, retryAfterSeconds: null };
    }
    return answerFromShop(db, shop, item, now);
  }

  listAffectedShops(target: StopTarget): string[] {
    return findAffectedShops(drizzle(this.ctx.storage), target).map(({ name }) => name);
  }

  // 消したかを返す。止めた店を見分け直せるよう、shops・shop_domains・shop_names は残す
  eraseShop(name: string): boolean {
    const db = drizzle(this.ctx.storage);
    return this.ctx.storage.transactionSync(
      () =>
        findAffectedShops(db, { scope: "shop", shop: name }).flatMap(({ id }) =>
          [checks, searches, menus].flatMap((table) =>
            db.delete(table).where(eq(table.shopId, id)).returning({ id: table.id }).all(),
          ),
        ).length > 0,
    );
  }
}

const findAffectedShops = (db: CatalogDatabase, target: StopTarget): Shop[] =>
  listShops(db).filter((shop) => isHitByStop(target, readStoppableShop(db, shop)));
