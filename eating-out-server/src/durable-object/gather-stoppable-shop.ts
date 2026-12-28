import type { StoppableShop } from "../domain/is-hit-by-stop";
import type { CatalogDatabase } from "./catalog-database";
import { findShops } from "./find-shops";
import { readStoppableShop } from "./read-stoppable-shop";

export const gatherStoppableShop = (
  db: CatalogDatabase,
  { names, domains }: StoppableShop,
): StoppableShop => {
  const registered = names
    .flatMap((name) => findShops(db, name, ["developer"]))
    .map((shop) => readStoppableShop(db, shop, ["developer"]));
  return {
    names: [...names, ...registered.flatMap((shop) => shop.names)],
    domains: [...domains, ...registered.flatMap((shop) => shop.domains)],
  };
};
