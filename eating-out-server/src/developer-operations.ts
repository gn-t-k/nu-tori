import { withSentry } from "@sentry/cloudflare";
import { WorkerEntrypoint } from "cloudflare:workers";
import { R } from "@praha/byethrow";
import type { SourceReading } from "../source-worker/read-source";
import type { AiSpending } from "./domain/ai-spending";
import { checkMenuRows } from "./domain/check-menu-rows";
import type { ForgetNameAnswer } from "./domain/forget-name-answer";
import { parseDomain } from "./domain/parse-domain";
import type {
  ReadSourceAnswer,
  RegisterAnswer,
  Registration,
  SourceFailure,
  SourceRequest,
} from "./domain/registration";
import type { RetractAnswer } from "./domain/retract-answer";
import type { ShopStatus } from "./domain/shop-status";
import type { StopChange, StopPreview, StopReason, StopTarget } from "./domain/stop-target";
import { getCatalogDurableObject } from "./durable-object/get-catalog-durable-object";
import { getStopsDurableObject } from "./durable-object/get-stops-durable-object";
import { readStops } from "./durable-object/read-stops";
import { reportException } from "./observability/report-exception";
import { settleReaderCall } from "./settle-reader-call";
import { createSentryOptions } from "./observability/create-sentry-options";

class DeveloperOperationsBase extends WorkerEntrypoint<Env> {
  async stop(target: StopTarget, reason: StopReason): Promise<StopChange> {
    const changed = await getStopsDurableObject(this.env).stop(target, reason);
    return { changed, ...(await previewStop(this.env, target)) };
  }

  async resume(target: StopTarget): Promise<StopChange> {
    const changed = await getStopsDurableObject(this.env).resume(target);
    return { changed, ...(await previewStop(this.env, target)) };
  }

  async erase(shop: string): Promise<StopChange> {
    const { changed, affectedShops } = await this.stop({ scope: "shop", shop }, "operator");
    const erased = await getCatalogDurableObject(this.env).eraseShopValues(shop);
    return { changed: changed || erased, affectedShops };
  }

  previewStop(target: StopTarget): Promise<StopPreview> {
    return previewStop(this.env, target);
  }

  retract(shop: string): Promise<RetractAnswer> {
    return getCatalogDurableObject(this.env).retract({ shop, isPreview: false });
  }

  previewRetraction(shop: string): Promise<RetractAnswer> {
    return getCatalogDurableObject(this.env).retract({ shop, isPreview: true });
  }

  forgetName(name: string): Promise<ForgetNameAnswer> {
    return getCatalogDurableObject(this.env).forgetName(name);
  }

  async status(): Promise<{ shops: ShopStatus[]; aiSpending: AiSpending }> {
    const catalog = getCatalogDurableObject(this.env);
    const [shops, aiSpending] = await Promise.all([
      catalog.listShopStatuses(),
      catalog.readAiSpending(),
    ]);
    return { shops, aiSpending };
  }

  async readSource(request: SourceRequest): Promise<ReadSourceAnswer> {
    const reading = await readUnstoppedSource(this.env, { ...request, calledNames: [] });
    return R.isSuccess(reading)
      ? { result: "read", text: reading.value.text, contentHash: reading.value.contentHash }
      : { result: "refused", failure: reading.error };
  }

  async register(registration: Registration): Promise<RegisterAnswer> {
    const startedAt = new Date();
    const reading = await readUnstoppedSource(this.env, registration);
    if (R.isFailure(reading)) return { result: "refused", failure: reading.error };
    const { lines, contentHash, finalUrl, passedHosts } = reading.value;
    if (contentHash !== registration.contentHash) {
      return { result: "refused", failure: { reason: "content_changed" } };
    }
    const { shop, calledNames, url, isReplacement } = registration;
    const { hostname } = new URL(finalUrl);
    const redirectedDomain = hostname === new URL(url).hostname ? undefined : parseDomain(hostname);
    return getCatalogDurableObject(this.env).register({
      shop,
      calledNames,
      url,
      isReplacement,
      contentHash,
      domains: [
        ...registration.domains,
        ...(redirectedDomain === undefined ? [] : [redirectedDomain]),
      ],
      passedHosts,
      startedAt,
      check: checkMenuRows(registration.rows, lines, startedAt),
    });
  }
}

export const DeveloperOperations = withSentry(createSentryOptions, DeveloperOperationsBase);
export type DeveloperOperations = DeveloperOperationsBase;

const readUnstoppedSource = async (
  env: Env,
  request: SourceRequest & Pick<Registration, "calledNames">,
): R.ResultAsync<SourceReading, SourceFailure> => {
  const startedAt = new Date();
  const [stopChecks, stoppable] = await Promise.all([
    readStops(env),
    getCatalogDurableObject(env).gatherStoppableShop({
      names: [request.shop, ...request.calledNames],
      domains: request.domains,
    }),
  ]);
  if (stopChecks.isShopStopped(stoppable)) return R.fail({ reason: "stopped" });
  const { shop, url, domains } = request;
  const { stoppedDomains } = stopChecks;
  const reading = await settleReaderCall(env.SOURCE_READER.read({ url, domains, stoppedDomains }));
  if (R.isFailure(reading) && reading.error.reason === "robots_disallowed") {
    await getCatalogDurableObject(env).recordRobotsRefusal({ shop, url, startedAt });
  }
  return reading;
};

const previewStop = (env: Env, target: StopTarget): Promise<StopPreview> =>
  getCatalogDurableObject(env)
    .listAffectedShops(target)
    .then(
      (affectedShops) => ({ affectedShops }),
      (error: unknown) => {
        reportException("停止に当たる店を読めない", error);
        return { affectedShops: null };
      },
    );
