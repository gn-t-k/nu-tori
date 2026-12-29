import { searchMeals } from "../../meal/domain/search-meals";
import type { SentText } from "../../sent-text/domain/sent-text";
import type { ReplyLookups } from "./reply-lookups";

export const createReplyLookups = (
  stores: Parameters<typeof searchMeals>[0],
  { sentAt }: Pick<SentText, "sentAt">,
): ReplyLookups => ({
  searchMeals: (query) => searchMeals(stores, query, sentAt),
});
