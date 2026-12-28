import { isHitByStop, type StoppableShop } from "../domain/is-hit-by-stop";
import type { StopTarget } from "../domain/stop-target";
import { reportException } from "../observability/report-exception";
import { getStopsDurableObject } from "./get-stops-durable-object";

export type StopChecks = {
  isServiceStopped: boolean;
  isShopStopped: (shop: StoppableShop) => boolean;
  stoppedDomains: string[];
};

type StopsEnv = Pick<Env, "ALL_STOPPED" | "STOPS">;

export const readStops = (env: StopsEnv): Promise<StopChecks> =>
  createStopChecks(env, (stops) => stops.listOpenStops());

export const readStopsSince = (env: StopsEnv, since: Date): Promise<StopChecks> =>
  createStopChecks(env, (stops) => stops.listStopsInEffectSince(since));

const createStopChecks = async (
  env: StopsEnv,
  list: (stops: ReturnType<typeof getStopsDurableObject>) => Promise<StopTarget[]>,
): Promise<StopChecks> => {
  if (env.ALL_STOPPED !== "false") return everythingStopped;
  const targets = await list(getStopsDurableObject(env)).catch((error: unknown) => {
    reportException("停止を読めないので、すべて止まっているとみなす", error);
    return undefined;
  });
  if (targets === undefined) return everythingStopped;
  return {
    isServiceStopped: targets.some(({ scope }) => scope === "service"),
    isShopStopped: (shop) => targets.some((target) => isHitByStop(target, shop)),
    stoppedDomains: targets.flatMap((target) => (target.scope === "domain" ? [target.domain] : [])),
  };
};

const everythingStopped: StopChecks = {
  isServiceStopped: true,
  isShopStopped: () => true,
  stoppedDomains: [],
};
