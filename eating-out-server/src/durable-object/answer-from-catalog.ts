import type { OpenedMenu } from "../domain/opened-menu";
import type { AnswerWithoutItems } from "../domain/search-answer";
import { answerFromShop } from "./answer-from-shop";
import type { CatalogDatabase } from "./catalog-database";
import type { MenuRechecker } from "./create-menu-rechecker";
import type { MenuResearch } from "./create-menu-research";
import type { AnswerUnknownShop } from "./create-unknown-shop-answerer";
import { findShops } from "./find-shops";
import { readStoppableShop } from "./read-stoppable-shop";
import type { StopChecks } from "./read-stops";

export const answerFromCatalog = <TAnswer>(
  db: CatalogDatabase,
  { words, requester }: { words: string; requester: string | undefined },
  composeAnswer: (opened: OpenedMenu) => TAnswer,
  {
    stopChecks,
    answerUnknownShop,
    menuRechecker,
    menuResearch,
  }: {
    stopChecks: StopChecks;
    answerUnknownShop: AnswerUnknownShop;
    menuRechecker: MenuRechecker;
    menuResearch: MenuResearch | undefined;
  },
  now: Date,
): TAnswer | AnswerWithoutItems => {
  if (stopChecks.isServiceStopped) {
    return { answer: "not_found", reason: "stopped", retryAfterSeconds: null };
  }
  const [shop, ...others] = findShops(db, words);
  if (shop === undefined) return answerUnknownShop(words, { stopChecks, requester }, now);
  if (others.length > 0) {
    return { answer: "choose_shop", shops: [shop, ...others].map(({ name }) => name) };
  }
  const { names, domains } = readStoppableShop(db, shop);
  if (stopChecks.isShopStopped({ names: [words, ...names], domains })) {
    return { answer: "not_found", reason: "stopped", shop: shop.name, retryAfterSeconds: null };
  }
  return answerFromShop(
    db,
    shop,
    composeAnswer,
    { requester, stopChecks, menuRechecker, menuResearch },
    now,
  );
};
