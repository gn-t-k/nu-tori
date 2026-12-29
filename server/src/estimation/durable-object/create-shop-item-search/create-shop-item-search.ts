import { match } from "ts-pattern";
import type { FoundShopItems, SearchShopItem, ShopItemQuery } from "../../domain/search-shop-item";
import { searchAnswerSchema } from "./search-answer-schema";
import { toFoundShopItems } from "./to-found-shop-items";

export const createShopItemSearch =
  (eatingOut: object, { timeLimitMs }: { timeLimitMs: number } = { timeLimitMs: 2_000 }) =>
  async (query: Parameters<SearchShopItem>[0]): ReturnType<SearchShopItem> => {
    const startedAt = Date.now();
    const searched = await searchWithinTimeLimit(eatingOut, query, timeLimitMs);
    // 店と品の名前は記録の中身なので出さない。例外は、文に名前が入りうるので種類だけを出す（ADR-0017）
    console.log({
      route: "eating_out_search",
      result: searched.result,
      error: searched.result === "threw" ? toErrorName(searched.error) : undefined,
      durationMs: Date.now() - startedAt,
    });
    return searched.result === "found" ? searched.found : undefined;
  };

type Searched =
  | { result: "found"; found: FoundShopItems }
  | { result: "choose_shop" | "pending" | "not_found" | "failed" | "unreadable" | "timed_out" }
  | { result: "threw"; error: unknown };

const searchWithinTimeLimit = async (
  eatingOut: object,
  query: ShopItemQuery,
  timeLimitMs: number,
): Promise<Searched> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      search(eatingOut, query),
      new Promise<Searched>((resolve) => {
        timer = setTimeout(() => resolve({ result: "timed_out" }), timeLimitMs);
      }),
    ]);
  } catch (error) {
    return { result: "threw", error };
  } finally {
    clearTimeout(timer);
  }
};

const search = async (eatingOut: object, query: ShopItemQuery): Promise<Searched> => {
  if (!isEatingOut(eatingOut)) {
    return { result: "unreadable" };
  }
  const read = searchAnswerSchema.safeParse(await eatingOut.search(query));
  return read.success
    ? match(read.data)
        .returnType<Searched>()
        .with({ answer: "found" }, (answer) => ({
          result: "found",
          found: toFoundShopItems(answer),
        }))
        .with(
          { answer: "choose_shop" },
          { answer: "pending" },
          { answer: "not_found" },
          { answer: "failed" },
          ({ answer }) => ({ result: answer }),
        )
        .exhaustive()
    : { result: "unreadable" };
};

// 別の Worker の型は、生成した Env に入らない。答えは外の値として受け、形を確かめて使う
const isEatingOut = (
  binding: object,
): binding is { search: (query: ShopItemQuery) => Promise<unknown> } => "search" in binding;

const toErrorName = (error: unknown): string =>
  error instanceof Error ? error.name : typeof error;
