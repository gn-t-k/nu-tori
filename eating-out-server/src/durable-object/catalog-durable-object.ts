import { instrumentDurableObjectWithSentry } from "@sentry/cloudflare";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { DurableObject } from "cloudflare:workers";
import { type AnthropicKey, createShopIdentifier } from "../anthropic/create-shop-identifier";
import { isHitByStop, type StoppableShop } from "../domain/is-hit-by-stop";
import type { ForgetNameAnswer } from "../domain/forget-name-answer";
import { isShopName } from "../domain/is-shop-name";
import type { RegisterAnswer } from "../domain/registration";
import type { RetractAnswer } from "../domain/retract-answer";
import type { SearchAnswer, SearchQuery } from "../domain/search-answer";
import type { ShopStatus } from "../domain/shop-status";
import type { StopTarget } from "../domain/stop-target";
import { answerFromCatalog } from "./answer-from-catalog";
import { applyDurableObjectMigrations } from "./apply-durable-object-migrations";
import { catalogMigrations } from "./catalog-migrations";
import { catalogTables } from "./catalog-tables";
import { createMenuRechecker, type MenuRechecker } from "./create-menu-rechecker";
import { type AnswerUnknownShop, createUnknownShopAnswerer } from "./create-unknown-shop-answerer";
import { forgetName } from "./forget-name";
import { gatherStoppableShop } from "./gather-stoppable-shop";
import { listShopStatuses } from "./list-shop-statuses";
import { listShops } from "./list-shops";
import { readStoppableShop } from "./read-stoppable-shop";
import { readStops, readStopsSince } from "./read-stops";
import { recordRobotsRefusal, type RobotsRefusal } from "./record-robots-refusal";
import { retractMenu } from "./retract-menu";
import { type CheckedRegistration, saveRegistration } from "./save-registration";
import { createSentryOptions } from "../observability/create-sentry-options";

const { checks, menus, searches } = catalogTables;

class CatalogDurableObjectBase extends DurableObject<Env & AnthropicKey> {
  readonly #answerUnknownShop: AnswerUnknownShop;
  readonly #menuRechecker: MenuRechecker;

  constructor(ctx: DurableObjectState, env: Env & AnthropicKey) {
    super(ctx, env);
    applyDurableObjectMigrations(ctx.storage, catalogMigrations);
    this.#answerUnknownShop = createUnknownShopAnswerer(ctx, createShopIdentifier(env));
    this.#menuRechecker = createMenuRechecker(ctx, env);
  }

  async search(query: SearchQuery): Promise<SearchAnswer> {
    if (!isShopName(query.shop)) {
      return { answer: "failed", reason: "invalid_shop", retryAfterSeconds: null };
    }
    const stopChecks = await readStops(this.env);
    return answerFromCatalog(
      drizzle(this.ctx.storage),
      query,
      {
        stopChecks,
        answerUnknownShop: this.#answerUnknownShop,
        menuRechecker: this.#menuRechecker,
      },
      new Date(),
    );
  }

  listAffectedShops(target: StopTarget): string[] {
    const db = drizzle(this.ctx.storage);
    return listShops(db)
      .filter((shop) => isHitByStop(target, readStoppableShop(db, shop)))
      .map(({ name }) => name);
  }

  async listShopStatuses(): Promise<ShopStatus[]> {
    const stopChecks = await readStops(this.env);
    return listShopStatuses(drizzle(this.ctx.storage), stopChecks, new Date());
  }

  gatherStoppableShop(known: StoppableShop): StoppableShop {
    return gatherStoppableShop(drizzle(this.ctx.storage), known);
  }

  // Durable Object は、ほかの Durable Object の答えを待つあいだに次の呼び出し（eraseShopValues など）を始める
  register(registration: CheckedRegistration): Promise<RegisterAnswer> {
    return this.ctx.blockConcurrencyWhile(async () => {
      const { shop, calledNames, domains, passedHosts, startedAt } = registration;
      const stopChecks = await readStopsSince(this.env, startedAt);
      const db = drizzle(this.ctx.storage);
      const stoppable = gatherStoppableShop(db, {
        names: [shop, ...calledNames],
        domains: [...domains, ...passedHosts],
      });
      if (stopChecks.isShopStopped(stoppable)) {
        return { result: "refused", failure: { reason: "stopped" } };
      }
      return this.ctx.storage.transactionSync(() => saveRegistration(db, registration, new Date()));
    });
  }

  recordRobotsRefusal(refusal: RobotsRefusal): void {
    this.ctx.storage.transactionSync(() =>
      recordRobotsRefusal(drizzle(this.ctx.storage), refusal, new Date()),
    );
  }

  retract(request: { shop: string; isPreview: boolean }): RetractAnswer {
    return this.ctx.storage.transactionSync(() =>
      retractMenu(drizzle(this.ctx.storage), request, new Date()),
    );
  }

  forgetName(name: string): ForgetNameAnswer {
    return this.ctx.storage.transactionSync(() => forgetName(drizzle(this.ctx.storage), name));
  }

  eraseShopValues(name: string): boolean {
    const db = drizzle(this.ctx.storage);
    return this.ctx.storage.transactionSync(
      () =>
        listShops(db)
          .filter((shop) => isHitByStop({ scope: "shop", shop: name }, readStoppableShop(db, shop)))
          .flatMap(({ id }) =>
            [checks, searches, menus].flatMap((table) =>
              db.delete(table).where(eq(table.shopId, id)).returning({ id: table.id }).all(),
            ),
          ).length > 0,
    );
  }
}

export const CatalogDurableObject = instrumentDurableObjectWithSentry(
  createSentryOptions,
  CatalogDurableObjectBase,
);
