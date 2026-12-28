import { instrumentDurableObjectWithSentry } from "@sentry/cloudflare";
import { and, eq, gte, isNull, notExists, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { DurableObject } from "cloudflare:workers";
import { match } from "ts-pattern";
import { normalizeName } from "../domain/normalize-name";
import type { StopReason, StopTarget } from "../domain/stop-target";
import { applyDurableObjectMigrations } from "./apply-durable-object-migrations";
import { stopsMigrations } from "./stops-migrations";
import { stopsTables } from "./stops-tables";
import { createSentryOptions } from "../observability/create-sentry-options";

const { stops, stopEnds } = stopsTables;

class StopsDurableObjectBase extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    applyDurableObjectMigrations(ctx.storage, stopsMigrations);
  }

  listOpenStops(): StopTarget[] {
    const db = drizzle(this.ctx.storage);
    return db
      .select({ scope: stops.scope, target: stops.target })
      .from(stops)
      .where(isOpen(db))
      .all()
      .map(toStopTarget);
  }

  listStopsInEffectSince(since: Date): StopTarget[] {
    return drizzle(this.ctx.storage)
      .select({ scope: stops.scope, target: stops.target })
      .from(stops)
      .leftJoin(stopEnds, eq(stopEnds.stopId, stops.id))
      .where(or(isNull(stopEnds.stopId), gte(stopEnds.endedAt, since)))
      .all()
      .map(toStopTarget);
  }

  stop(target: StopTarget, reason: StopReason): boolean {
    const db = drizzle(this.ctx.storage);
    const row = toStopRow(target);
    if (findOpenStops(db, row).length > 0) return false;
    db.insert(stops)
      .values({ ...row, reason, stoppedAt: new Date() })
      .run();
    return true;
  }

  resume(target: StopTarget): boolean {
    const db = drizzle(this.ctx.storage);
    const openStops = findOpenStops(db, toStopRow(target));
    if (openStops.length === 0) return false;
    const endedAt = new Date();
    db.insert(stopEnds)
      .values(openStops.map(({ id }) => ({ stopId: id, endedAt })))
      .run();
    return true;
  }
}

export const StopsDurableObject = instrumentDurableObjectWithSentry(
  createSentryOptions,
  StopsDurableObjectBase,
);

type Database = ReturnType<typeof drizzle>;
type StopRow = Pick<typeof stops.$inferSelect, "scope" | "target">;

const findOpenStops = (db: Database, { scope, target }: StopRow) =>
  db
    .select({ id: stops.id })
    .from(stops)
    .where(and(eq(stops.scope, scope), eq(stops.target, target), isOpen(db)))
    .all();

const isOpen = (db: Database) =>
  notExists(db.select().from(stopEnds).where(eq(stopEnds.stopId, stops.id)));

const toStopRow = (target: StopTarget): StopRow =>
  match(target)
    .with({ scope: "service" }, ({ scope }) => ({ scope, target: "" }))
    .with({ scope: "domain" }, ({ scope, domain }) => ({ scope, target: domain }))
    .with({ scope: "shop" }, ({ scope, shop }) => ({ scope, target: normalizeName(shop) }))
    .exhaustive();

const toStopTarget = ({ scope, target }: StopRow): StopTarget =>
  match(scope)
    .with("service", () => ({ scope: "service" as const }))
    .with("domain", () => ({ scope: "domain" as const, domain: target }))
    .with("shop", () => ({ scope: "shop" as const, shop: target }))
    .exhaustive();
