import { WorkerEntrypoint } from "cloudflare:workers";
import type { StopChange, StopPreview, StopReason, StopTarget } from "./domain/stop-target";
import { getCatalogDurableObject } from "./durable-object/get-catalog-durable-object";
import { getStopsDurableObject } from "./durable-object/get-stops-durable-object";

export class DeveloperOperations extends WorkerEntrypoint<Env> {
  async stop(target: StopTarget, reason: StopReason): Promise<StopChange> {
    const changed = await getStopsDurableObject(this.env).stop(target, reason);
    return { changed, ...(await previewStop(this.env, target)) };
  }

  async resume(target: StopTarget): Promise<StopChange> {
    const changed = await getStopsDurableObject(this.env).resume(target);
    return { changed, ...(await previewStop(this.env, target)) };
  }

  // 途中で落ちても値が返らないよう、先に止める
  async erase(shop: string): Promise<StopChange> {
    const { changed, affectedShops } = await this.stop({ scope: "shop", shop }, "operator");
    const erased = await getCatalogDurableObject(this.env).eraseShop(shop);
    return { changed: changed || erased, affectedShops };
  }

  previewStop(target: StopTarget): Promise<StopPreview> {
    return previewStop(this.env, target);
  }
}

// 値のデータベースが壊れていても、止める・再開するは済ませて返す
const previewStop = (env: Env, target: StopTarget): Promise<StopPreview> =>
  getCatalogDurableObject(env)
    .listAffectedShops(target)
    .then(
      (affectedShops) => ({ affectedShops }),
      (error: unknown) => {
        console.error("停止に当たる店を読めない", error);
        return { affectedShops: null };
      },
    );
