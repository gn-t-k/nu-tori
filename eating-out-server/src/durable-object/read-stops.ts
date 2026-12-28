import { isHitByStop, type StoppableShop } from "../domain/is-hit-by-stop";
import { getStopsDurableObject } from "./get-stops-durable-object";

export type StopChecks = {
  isServiceStopped: boolean;
  isShopStopped: (shop: StoppableShop) => boolean;
};

export const readStops = async (env: Pick<Env, "ALL_STOPPED" | "STOPS">): Promise<StopChecks> => {
  if (env.ALL_STOPPED !== "false") return everythingStopped;
  const openStops = await getStopsDurableObject(env)
    .listOpenStops()
    .catch((error: unknown) => {
      console.error("停止を読めないので、すべて止まっているとみなす", error);
      return undefined;
    });
  if (openStops === undefined) return everythingStopped;
  return {
    isServiceStopped: openStops.some(({ scope }) => scope === "service"),
    isShopStopped: (shop) => openStops.some((stop) => isHitByStop(stop, shop)),
  };
};

const everythingStopped: StopChecks = { isServiceStopped: true, isShopStopped: () => true };
