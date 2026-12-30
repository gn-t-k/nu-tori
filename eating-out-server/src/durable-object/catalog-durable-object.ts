import { instrumentDurableObjectWithSentry } from "@sentry/cloudflare";
import { R } from "@praha/byethrow";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { DurableObject } from "cloudflare:workers";
import type { AnthropicKey } from "../anthropic/anthropic-key";
import { isHitByStop, type StoppableShop } from "../domain/is-hit-by-stop";
import type { AiSpending } from "../domain/ai-spending";
import type { AiModel, AiUsage } from "../domain/compute-ai-cost";
import type { SiteFinding } from "../domain/create-site-explorer";
import type { ShopToResearch } from "../domain/menu-researcher";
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
import {
  beginPagesRecheck,
  beginRecheck,
  type PagesToOpenAgain,
  type RecheckTask,
} from "./begin-recheck";
import {
  beginResearchCall,
  type BegunResearchCall,
  type ResearchCall,
} from "./begin-research-call";
import type { CatalogDatabase } from "./catalog-database";
import { createMenuResearch, type MenuResearch } from "./create-menu-research";
import { deleteExpiredRecords } from "./delete-expired-records";
import { deleteShopValues } from "./delete-shop-values";
import { findCurrentMenu } from "./find-current-menu";
import { findIdentifiedShop } from "./find-identified-shop";
import type { ActiveSearch, StartedSearch } from "./find-unfinished-search";
import { finishSearch } from "./finish-search";
import { countUnreadBatches, listUnreadPages, type SearchPage } from "./list-unread-pages";
import { runActiveSearch } from "./run-active-search";
import { type PageReading, savePageReadings } from "./save-page-readings";
import { saveSearchFinding } from "./save-search-finding";
import { recordSearchMiss } from "./settle-search";
import { catalogMigrations } from "./catalog-migrations";
import { catalogTables } from "./catalog-tables";
import { createMenuRechecker, type MenuRechecker } from "./create-menu-rechecker";
import { type AnswerUnknownShop, createUnknownShopAnswerer } from "./create-unknown-shop-answerer";
import { findUnfinishedNameKey, type StartedLookup } from "./find-unfinished-name-key";
import type { StartedRecheck } from "./find-unfinished-recheck";
import { forgetName } from "./forget-name";
import { gatherStoppableShop } from "./gather-stoppable-shop";
import { listShopStatuses } from "./list-shop-statuses";
import { listShops, type Shop } from "./list-shops";
import { readAiSpending } from "./read-ai-spending";
import { readStoppableShop } from "./read-stoppable-shop";
import { readStops, readStopsSince } from "./read-stops";
import {
  compareRecheckedPages,
  confirmRecheck,
  type RecheckContext,
  type RecheckedPages,
  type RecheckOutcome,
  type RecheckReading,
  recordRecheck,
} from "./record-recheck";
import { recordRobotsRefusal, type RobotsRefusal } from "./record-robots-refusal";
import { retractMenu } from "./retract-menu";
import { scheduleCleanup } from "./schedule-cleanup";
import { type FinishedIdentification, saveIdentification } from "./save-identification";
import { type CheckedRegistration, saveRegistration } from "./save-registration";
import { takeLookupRequester } from "./take-lookup-requester";
import { createSentryOptions } from "../observability/create-sentry-options";
import { reportAndThrow } from "../observability/report-and-throw";
import { reportException } from "../observability/report-exception";

const { aiCallUsages, lookupMisses, searchPickups } = catalogTables;

// unchanged は、照らしたページが変わっておらず、まだ書き終えていないこと
export type RecheckStepOutcome = BackgroundOutcome | "unchanged";

export type BegunSearch = {
  shop: ShopToResearch;
  stoppedDomains: string[];
  batchCount: number | undefined;
};

export type BegunReading = Omit<BegunSearch, "batchCount"> & { pages: SearchPage[] };

class CatalogDurableObjectBase extends DurableObject<Env & AnthropicKey> {
  readonly #answerUnknownShop: AnswerUnknownShop;
  readonly #menuRechecker: MenuRechecker;
  readonly #menuResearch: MenuResearch | undefined;

  constructor(ctx: DurableObjectState, env: Env & AnthropicKey) {
    super(ctx, env);
    applyDurableObjectMigrations(ctx.storage, catalogMigrations);
    this.#answerUnknownShop = createUnknownShopAnswerer(ctx, env);
    this.#menuRechecker = createMenuRechecker(ctx, env);
    this.#menuResearch = createMenuResearch(ctx, env);
  }

  search({ item, ...asked }: SearchQuery): Promise<SearchAnswer> {
    return this.#answer(asked, (opened) => composeSearchAnswer(opened, item));
  }

  listMenu({ item, ...asked }: MenuQuery): Promise<MenuAnswer> {
    return this.#answer(asked, (opened) => composeMenuAnswer(opened, item));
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

  readAiSpending(): AiSpending {
    return readAiSpending(drizzle(this.ctx.storage), new Date());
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

  async beginRecheck(started: StartedRecheck): Promise<RecheckTask | undefined> {
    const stopChecks = await readStopsSince(this.env, new Date(started.startedAt));
    return beginRecheck(drizzle(this.ctx.storage), started, stopChecks);
  }

  async beginPagesRecheck(
    started: StartedRecheck,
    batch: number,
  ): Promise<PagesToOpenAgain | undefined> {
    const stopChecks = await readStopsSince(this.env, new Date(started.startedAt));
    return beginPagesRecheck(drizzle(this.ctx.storage), { ...started, batch }, stopChecks);
  }

  finishRecheck(started: StartedRecheck, reading: RecheckReading): Promise<RecheckStepOutcome> {
    return this.#settleRecheck(started, (db, context) =>
      recordRecheck(db, started, reading, context),
    );
  }

  finishPagesRecheck(
    started: StartedRecheck,
    { batch, ...reading }: RecheckedPages,
  ): Promise<RecheckStepOutcome> {
    return this.#settleRecheck(started, (db, context) =>
      compareRecheckedPages(db, { ...started, batch }, reading, context),
    );
  }

  confirmRecheck(started: StartedRecheck): Promise<RecheckStepOutcome> {
    return this.#settleRecheck(started, (db, context) => confirmRecheck(db, started, context));
  }

  async recordRecheckFailure(started: StartedRecheck): Promise<void> {
    const stopChecks = await readStopsSince(this.env, new Date(started.startedAt));
    const reading = R.fail({ reason: "source_error", cause: { type: "source_reader" } } as const);
    recordRecheck(drizzle(this.ctx.storage), started, reading, { stopChecks, now: new Date() });
  }

  async beginIdentification(
    started: StartedLookup,
    model: AiModel,
  ): Promise<BegunIdentification | undefined> {
    const stopChecks = await readStops(this.env);
    return beginIdentification(
      drizzle(this.ctx.storage),
      started,
      { model, stopChecks },
      new Date(),
    );
  }

  async finishIdentification(
    started: StartedLookup,
    finished: FinishedIdentification,
  ): Promise<BackgroundOutcome> {
    const outcome = this.#saveIdentification(started, finished);
    const db = drizzle(this.ctx.storage);
    const requester = takeLookupRequester(db, started);
    const shop = findIdentifiedShop(db, started.lookupId);
    if (shop !== undefined && findCurrentMenu(db, shop.id) === undefined) {
      await this.#startResearch(shop, requester);
    }
    return outcome;
  }

  recordLookupFailure(started: StartedLookup): void {
    const db = drizzle(this.ctx.storage);
    if (findUnfinishedNameKey(db, started) === undefined) return;
    const { lookupId } = started;
    takeLookupRequester(db, started);
    db.insert(lookupMisses)
      .values({ lookupId, reason: "source_error", missedAt: new Date() })
      .run();
  }

  beginSearch(started: StartedSearch): Promise<BegunSearch | undefined> {
    return this.#runActiveSearch(started, (db, search, now) => {
      const { searchId, shop, domains, stoppedDomains } = search;
      db.insert(searchPickups).values({ searchId, pickedUpAt: now }).onConflictDoNothing().run();
      const batchCount = countUnreadBatches(db, searchId);
      return {
        shop: { name: shop.name, domains },
        stoppedDomains,
        batchCount: batchCount === 0 ? undefined : batchCount,
      };
    });
  }

  beginResearchCall(
    started: StartedSearch,
    call: ResearchCall,
  ): Promise<BegunResearchCall | undefined> {
    return this.#runActiveSearch(started, (db, search, now) =>
      beginResearchCall(db, search, call, now),
    );
  }

  recordResearchUsage(aiCallId: number, usage: AiUsage): void {
    drizzle(this.ctx.storage)
      .insert(aiCallUsages)
      .values({ aiCallId, ...usage })
      .run();
  }

  saveSearchFinding(
    started: StartedSearch,
    finding: SiteFinding,
    passedHosts: string[],
  ): Promise<number | undefined> {
    return this.#runActiveSearch(
      started,
      (db, search, now) => saveSearchFinding(db, search, finding, now),
      passedHosts,
    );
  }

  beginReading(started: StartedSearch, batch: number): Promise<BegunReading | undefined> {
    return this.#runActiveSearch(started, (db, { searchId, shop, domains, stoppedDomains }) => ({
      shop: { name: shop.name, domains },
      stoppedDomains,
      pages: listUnreadPages(db, searchId, batch),
    }));
  }

  async savePageReadings(
    started: StartedSearch,
    readings: PageReading[],
    passedHosts: string[],
  ): Promise<void> {
    await this.#runActiveSearch(
      started,
      (db, search) => savePageReadings(db, search, readings),
      passedHosts,
    );
  }

  async finishSearch(started: StartedSearch): Promise<void> {
    await this.#runActiveSearch(started, finishSearch);
  }

  async recordSearchFailure(started: StartedSearch): Promise<void> {
    await this.#runActiveSearch(started, (db, { searchId }, now) =>
      recordSearchMiss(db, searchId, "source_error", now),
    );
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
          .filter(({ id }) => deleteShopValues(db, id)).length > 0,
    );
  }

  override async alarm(): Promise<void> {
    const now = new Date();
    if (deleteExpiredRecords(drizzle(this.ctx.storage), now)) {
      await scheduleCleanup(this.ctx.storage, now);
    }
  }

  async #startResearch(shop: Shop, requester?: string): Promise<void> {
    if (this.#menuResearch === undefined) return;
    const stopChecks = await readStops(this.env);
    this.#menuResearch.start(shop, { stopChecks, requester }, new Date());
  }

  #saveIdentification(started: StartedLookup, finished: FinishedIdentification): BackgroundOutcome {
    try {
      return saveIdentification(this.ctx.storage, started, finished, new Date());
    } catch (error) {
      reportException("店の見分けに失敗した", error);
      return "failed";
    }
  }

  async #settleRecheck(
    started: StartedRecheck,
    settle: (db: CatalogDatabase, context: RecheckContext) => RecheckOutcome,
  ): Promise<RecheckStepOutcome> {
    const stopChecks = await readStopsSince(this.env, new Date(started.startedAt));
    try {
      const outcome = settle(drizzle(this.ctx.storage), { stopChecks, now: new Date() });
      if (outcome.state === "unchanged") return outcome.state;
      if (outcome.shopToResearch !== undefined) await this.#startResearch(outcome.shopToResearch);
      return "settled";
    } catch (error) {
      reportException("裏の作業の途中で落ちた", error);
      return "failed";
    }
  }

  async #runActiveSearch<T>(
    started: StartedSearch,
    work: (db: CatalogDatabase, search: ActiveSearch, now: Date) => T,
    passedHosts: readonly string[] = [],
  ): Promise<T | undefined> {
    const stopChecks = await readStopsSince(this.env, new Date(started.startedAt));
    try {
      const isResearchEnabled = this.#menuResearch !== undefined;
      const checks = { stopChecks, passedHosts, isResearchEnabled };
      return runActiveSearch(this.ctx.storage, started, checks, work);
    } catch (error) {
      return reportAndThrow("表の調べものを書けなかった")(error);
    }
  }

  async #answer<TAnswer>(
    { shop: words, requester }: Omit<MenuQuery, "item">,
    composeAnswer: (opened: OpenedMenu) => TAnswer,
  ): Promise<TAnswer | AnswerWithoutItems> {
    if (!isShopName(words)) {
      return { answer: "failed", reason: "invalid_shop", retryAfterSeconds: null };
    }
    const stopChecks = await readStops(this.env);
    return answerFromCatalog(
      drizzle(this.ctx.storage),
      { words, requester },
      composeAnswer,
      {
        stopChecks,
        answerUnknownShop: this.#answerUnknownShop,
        menuRechecker: this.#menuRechecker,
        menuResearch: this.#menuResearch,
      },
      new Date(),
    );
  }
}

export const CatalogDurableObject = instrumentDurableObjectWithSentry(
  createSentryOptions,
  CatalogDurableObjectBase,
);
