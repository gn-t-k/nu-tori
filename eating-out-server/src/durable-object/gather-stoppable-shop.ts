import { isHitByStop, type StoppableShop } from "../domain/is-hit-by-stop";
import type { CatalogDatabase } from "./catalog-database";
import { listShops } from "./list-shops";
import { readStoppableShop } from "./read-stoppable-shop";

export const gatherStoppableShop = (
  db: CatalogDatabase,
  { names, domains }: StoppableShop,
): StoppableShop => {
  const registered = listShops(db)
    .map((shop) => readStoppableShop(db, shop))
    .filter((shop) => names.some((name) => isHitByStop({ scope: "shop", shop: name }, shop)));
  return {
    names: [...names, ...registered.flatMap((shop) => shop.names)],
    domains: [...domains, ...registered.flatMap((shop) => shop.domains)],
  };
};
