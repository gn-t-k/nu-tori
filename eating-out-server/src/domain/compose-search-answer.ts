import { match } from "ts-pattern";
import { findMenuItems } from "./find-menu-items";
import type { OpenedMenu } from "./opened-menu";
import type { SearchAnswer } from "./search-answer";

export const composeSearchAnswer = (
  { shop, menu, composeFound }: OpenedMenu,
  item: string,
): SearchAnswer =>
  match(findMenuItems(menu, item))
    .returnType<SearchAnswer>()
    .with({ result: "matched" }, ({ match: matched, items, rejectedItems }) => ({
      ...composeFound({ items, omittedItems: rejectedItems }),
      match: matched,
    }))
    .with({ result: "value_rejected" }, ({ result }) => ({
      answer: "not_found",
      reason: result,
      shop,
      retryAfterSeconds: null,
    }))
    .with({ result: "not_on_menu" }, ({ result }) => ({
      answer: "not_found",
      reason: result,
      shop,
      retryAfterSeconds: null,
      itemNames: [...new Set([...menu.items, ...menu.rejectedSizes].map(({ name }) => name))],
    }))
    .exhaustive();
