import { instrumentDurableObjectWithSentry } from "@sentry/cloudflare";
import { R } from "@praha/byethrow";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { DurableObject } from "cloudflare:workers";
import type { AnthropicKey } from "../anthropic/create-shop-identifier";
import type { SourceToRead } from "../../source-worker/fetch-source";
import { isHitByStop, type StoppableShop } from "../domain/is-hit-by-stop";
import { composeMenuAnswer } from "../domain/compose-menu-answer";
import { composeSearchAnswer } from "../domain/compose-search-answer";
import type { ForgetNameAnswer } from "../domain/forget-name-answer";
import type { BackgroundOutcome } from "../domain/background-outcome";
import { isShopName } from "../domain/is-shop-name";
import type { RegisterAnswer } from "../domain/registration";
import type { RetractAnswer } from "../domain/retract-answer";
import type { OpenedMenu } from "../domain/opened-menu";
import type {
  AnswerWithoutItems,
  MenuAnswer,
  MenuQuery,
  SearchAnswer,
  SearchQuery,
} from "../domain/search-answer";
import type { ShopStatus } from "../domain/shop-status";
import type { StopTarget } from "../domain/stop-target";
import { answerFromCatalog } from "./answer-from-catalog";
import { applyDurableObjectMigrations } from "./apply-durable-object-migrations";
import { beginIdentification, type BegunIdentification } from "./begin-identification";
import { beginRecheck } from "./begin-recheck";
import { catalogMigrations } from "./catalog-migrations";
import { catalogTables } from "./catalog-tables";
import { createMenuRechecker, type MenuRechecker } from "./create-menu-rechecker";
import { type AnswerUnknownShop, createUnknownShopAnswerer } from "./create-unknown-shop-answerer";
import { findUnfinishedNameKey, type StartedLookup } from "./find-unfinished-name-key";
import type { StartedRecheck } from "./find-unfinished-recheck";
import { forgetName } from "./forget-name";
import { gatherStoppableShop } from "./gather-stoppable-shop";
import { listShopStatuses } from "./list-shop-statuses";
import { listShops } from "./list-shops";
import { readStoppableShop } from "./read-stoppable-shop";
import { readStops, readStopsSince } from "./read-stops";
import { type RecheckReading, recordRecheck } from "./record-recheck";
import { recordRobotsRefusal, type RobotsRefusal } from "./record-robots-refusal";
import { retractMenu } from "./retract-menu";
import { type FinishedIdentification, saveIdentification } from "./save-identification";
import { type CheckedRegistration, saveRegistration } from "./save-registration";
import { createSentryOptions } from "../observability/create-sentry-options";
import { reportException } from "../observability/report-exception";

const { checks, lookupMisses, menus, searches } = catalogTables;

class CatalogDurableObjectBase extends DurableObject<Env & AnthropicKey> {
  readonly #answerUnknownShop: AnswerUnknownShop;
  readonly #menuRechecker: MenuRechecker;

  constructor(ctx: DurableObjectState, env: Env & AnthropicKey) {
    super(ctx, env);
    applyDurableObjectMigrations(ctx.storage, catalogMigrations);
    this.#answerUnknownShop = createUnknownShopAnswerer(ctx, env);
    this.#menuRechecker = createMenuRechecker(ctx, env);
  }

  search({ shop, item }: SearchQuery): Promise<SearchAnswer> {
    return this.#answer(shop, (opened) => composeSearchAnswer(opened, item));
  }

  listMenu({ shop, item }: MenuQuery): Promise<MenuAnswer> {
    return this.#answer(shop, (opened) => composeMenuAnswer(opened, item));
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

  async beginRecheck(started: StartedRecheck): Promise<SourceToRead | undefined> {
    const stopChecks = await readStopsSince(this.env, new Date(started.startedAt));
    return beginRecheck(drizzle(this.ctx.storage), started, stopChecks);
  }

  async finishRecheck(
    started: StartedRecheck,
    reading: RecheckReading,
  ): Promise<BackgroundOutcome> {
    const stopChecks = await readStopsSince(this.env, new Date(started.startedAt));
    try {
      recordRecheck(drizzle(this.ctx.storage), started, reading, stopChecks, new Date());
      return "settled";
    } catch (error) {
      reportException("裏の作業の途中で落ちた", error);
      return "failed";
    }
  }

  async recordRecheckFailure(started: StartedRecheck): Promise<void> {
    const stopChecks = await readStopsSince(this.env, new Date(started.startedAt));
    const reading = R.fail({ reason: "source_error", cause: { type: "source_reader" } } as const);
    recordRecheck(drizzle(this.ctx.storage), started, reading, stopChecks, new Date());
  }

  async beginIdentification(
    started: StartedLookup,
    model: string,
  ): Promise<BegunIdentification | undefined> {
    const stopChecks = await readStops(this.env);
    return beginIdentification(
      drizzle(this.ctx.storage),
      started,
      { model, stopChecks },
      new Date(),
    );
  }

  finishIdentification(
    started: StartedLookup,
    finished: FinishedIdentification,
  ): BackgroundOutcome {
    try {
      return saveIdentification(this.ctx.storage, started, finished, new Date());
    } catch (error) {
      reportException("店の見分けに失敗した", error);
      return "failed";
    }
  }

  recordLookupFailure(started: StartedLookup): void {
    const db = drizzle(this.ctx.storage);
    if (findUnfinishedNameKey(db, started) === undefined) return;
    const { lookupId } = started;
    db.insert(lookupMisses)
      .values({ lookupId, reason: "source_error", missedAt: new Date() })
      .run();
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

  async #answer<TAnswer>(
    shopWords: string,
    composeAnswer: (opened: OpenedMenu) => TAnswer,
  ): Promise<TAnswer | AnswerWithoutItems> {
    if (!isShopName(shopWords)) {
      return { answer: "failed", reason: "invalid_shop", retryAfterSeconds: null };
    }
    const stopChecks = await readStops(this.env);
    return answerFromCatalog(
      drizzle(this.ctx.storage),
      shopWords,
      composeAnswer,
      {
        stopChecks,
        answerUnknownShop: this.#answerUnknownShop,
        menuRechecker: this.#menuRechecker,
      },
      new Date(),
    );
  }
}

export const CatalogDurableObject = instrumentDurableObjectWithSentry(
  createSentryOptions,
  CatalogDurableObjectBase,
);
