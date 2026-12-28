import { isHitByStop, type StoppableShop } from "../domain/is-hit-by-stop";
import { getStopsDurableObject } from "./get-stops-durable-object";

// 止まっているかの判定はここだけで作る。店を渡さないときは、全体が止まっているかを答える。
// 停止を読めないときは、止まっているとみなす
export const readStops = async (
  env: Pick<Env, "ALL_STOPPED" | "STOPS">,
): Promise<(shop?: StoppableShop) => boolean> => {
  if (env.ALL_STOPPED !== "false") return () => true;
  const openStops = await getStopsDurableObject(env)
    .listOpenStops()
    .catch((error: unknown) => {
      console.error("停止を読めないので、すべて止まっているとみなす", error);
      return undefined;
    });
  if (openStops === undefined) return () => true;
  return (shop) =>
    openStops.some((stop) =>
      shop === undefined ? stop.scope === "service" : isHitByStop(stop, shop),
    );
};
