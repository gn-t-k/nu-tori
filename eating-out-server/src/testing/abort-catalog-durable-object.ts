import { env, runInDurableObject } from "cloudflare:test";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";

// abortAllDurableObjects は手元の Workflows の動く場所も落とし、手元では本番のようにひとりでに再開しない
export const abortCatalogDurableObject = async (): Promise<void> => {
  const reason = "テストが落とした";
  const aborting = runInDurableObject(getCatalogDurableObject(env), (_, state) =>
    state.abort(reason),
  );
  await aborting.catch((error: unknown) => {
    if (!(error instanceof Error && error.message.includes(reason))) throw error;
  });
};
