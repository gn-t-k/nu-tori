import { composeAnswerWithoutMenu } from "../domain/compose-answer-without-menu";
import { computeExpiresAt } from "../domain/compute-expires-at";
import { computeValueDates } from "../domain/compute-value-dates";
import { isStale } from "../domain/is-stale";
import type { OpenedMenu } from "../domain/opened-menu";
import type { AnswerWithoutItems } from "../domain/search-answer";
import { summarizeUnconfirmedChecks } from "../domain/summarize-unconfirmed-checks";
import type { CatalogDatabase } from "./catalog-database";
import type { MenuRechecker } from "./create-menu-rechecker";
import type { MenuResearch } from "./create-menu-research";
import { findCurrentMenu } from "./find-current-menu";
import { findLastConfirmation } from "./find-last-confirmation";
import { listFailures } from "./list-failures";
import type { Shop } from "./list-shops";
import { listUnconfirmedChecks } from "./list-unconfirmed-checks";
import { readMenu } from "./read-menu";
import type { StopChecks } from "./read-stops";
import { readValueHistory } from "./read-value-history";

export const answerFromShop = <TAnswer>(
  db: CatalogDatabase,
  shop: Shop,
  composeAnswer: (opened: OpenedMenu) => TAnswer,
  {
    requester,
    stopChecks,
    menuRechecker,
    menuResearch,
  }: {
    requester: string | undefined;
    stopChecks: StopChecks;
    menuRechecker: MenuRechecker;
    menuResearch: MenuResearch | undefined;
  },
  now: Date,
): TAnswer | AnswerWithoutItems => {
  const current = findCurrentMenu(db, shop.id);
  const lastConfirmation = findLastConfirmation(db, shop.id);
  if (current === undefined || lastConfirmation === undefined) {
    return (
      menuResearch?.start(shop, { stopChecks, requester }, now) ??
      composeAnswerWithoutMenu(shop.name, listFailures(db, shop.id), now)
    );
  }
  const { isRefusedByRobots, retryAfterSeconds } = summarizeUnconfirmedChecks(
    listUnconfirmedChecks(db, shop.id, lastConfirmation),
    now,
  );
  const { retractedAt } = lastConfirmation;
  const stale = isStale(current.checkedAt, retractedAt, now);
  if (stale && retryAfterSeconds === 0) {
    menuRechecker.start({ shopId: shop.id, current }, now);
  }
  if (isRefusedByRobots) {
    return { answer: "not_found", reason: "stopped", shop: shop.name, retryAfterSeconds: null };
  }
  return composeAnswer({
    shop: shop.name,
    menu: readMenu(db, current.menuId),
    composeFound: ({ items, omittedItems }) => {
      const findDates = computeValueDates(readValueHistory(db, shop.id));
      return {
        answer: "found",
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
        omittedItems,
        source: {
          shop: shop.name,
          url: current.sourceUrl,
          checkedAt: current.checkedAt.toISOString(),
          expiresAt: computeExpiresAt(current.checkedAt, retractedAt).toISOString(),
        },
        stale,
        working:
          menuRechecker.isRunning(shop.id, now) || menuResearch?.isRunning(shop.id, now) === true,
      };
    },
  });
};
