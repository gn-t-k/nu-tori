import { match } from "ts-pattern";
import type { OpenedMenu } from "./opened-menu";
import type { MenuAnswer } from "./search-answer";
import { selectMenuItems } from "./select-menu-items";

export const composeMenuAnswer = (
  { shop, menu, composeFound }: OpenedMenu,
  item: string | undefined,
): MenuAnswer =>
  match(selectMenuItems(menu, item))
    .returnType<MenuAnswer>()
    .with({ result: "selected" }, composeFound)
    .with({ result: "value_rejected" }, { result: "not_on_menu" }, ({ result }) => ({
      answer: "not_found",
      reason: result,
      shop,
      retryAfterSeconds: null,
    }))
    .exhaustive();
