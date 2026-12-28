import { match } from "ts-pattern";
import { composeAnswerWithoutMenu } from "../domain/compose-answer-without-menu";
import { computeValueDates } from "../domain/compute-value-dates";
import { findMenuItems } from "../domain/find-menu-items";
import type { SearchAnswer } from "../domain/search-answer";
import type { CatalogDatabase } from "./catalog-database";
import { type CurrentMenu, findCurrentMenu } from "./find-current-menu";
import { listFailures } from "./list-failures";
import type { Shop } from "./list-shops";
import { readMenu } from "./read-menu";
import { readValueHistory } from "./read-value-history";

export const answerFromShop = (
  db: CatalogDatabase,
  shop: Shop,
  item: string,
  now: Date,
): SearchAnswer => {
  const current = findCurrentMenu(db, shop.id);
  if (current === undefined) {
    return composeAnswerWithoutMenu(shop.name, listFailures(db, shop.id), now);
  }
  return match(findMenuItems(readMenu(db, current.menuId), item))
    .with({ result: "matched" }, ({ match: matched, items }): SearchAnswer => {
      const findDates = computeValueDates(readValueHistory(db, shop.id));
      return {
        answer: "found",
        match: matched,
        items: items.map(({ name, section, sizes }) => ({
          name,
          section,
          sizes: sizes.map((size) => {
            const dates = findDates(name, size.size);
            if (dates === undefined) throw new Error("今の表の品の日付が、残してある表に無い");
            return {
              ...size,
              firstRegisteredAt: dates.firstRegisteredAt.toISOString(),
              valuesChangedAt: dates.valuesChangedAt.toISOString(),
            };
          }),
        })),
        omittedItems: 0,
        ...describeSource(shop, current, now),
        working: false,
      };
    })
    .with({ result: "value_rejected" }, { result: "not_on_menu" }, ({ result }): SearchAnswer => ({
      answer: "not_found",
      reason: result,
      shop: shop.name,
      retryAfterSeconds: null,
    }))
    .exhaustive();
};

const describeSource = (shop: Shop, { sourceUrl, checkedAt }: CurrentMenu, now: Date) => {
  const expiresAt = new Date(checkedAt.getTime() + freshDays * 86_400_000);
  return {
    source: {
      shop: shop.name,
      url: sourceUrl,
      checkedAt: checkedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    },
    stale: now > expiresAt,
  };
};

const freshDays = 7;
