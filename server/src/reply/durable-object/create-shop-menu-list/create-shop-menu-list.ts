import { match } from "ts-pattern";
import { z } from "zod";
import { askEatingOut, logEatingOutCall } from "../../../durable-object/eating-out/ask-eating-out";
import { computeRequester } from "../../../durable-object/eating-out/compute-requester";
import type { ListShopMenu, ShopMenuAnswer, ShopMenuQuery } from "../../domain/list-shop-menu";

export const createShopMenuList =
  (
    eatingOut: object,
    { accountId, timeLimitMs = 5_000 }: { accountId: string; timeLimitMs?: number },
  ): ListShopMenu =>
  async ({ shop, item }) => {
    const startedAt = Date.now();
    const response = await askEatingOut(
      async () =>
        isEatingOut(eatingOut)
          ? eatingOut.listMenu({
              shop,
              ...(item === undefined ? {} : { item }),
              requester: await computeRequester(accountId, new Date(startedAt)),
            })
          : undefined,
      menuAnswerSchema,
      timeLimitMs,
    );
    const answer = response.result === "answered" ? response.answer : undefined;
    logEatingOutCall("eating_out_menu", answer?.answer ?? response.result, response, startedAt);
    return answer === undefined ? { type: "unavailable" } : toShopMenuAnswer(answer);
  };

const isEatingOut = (
  binding: object,
): binding is {
  listMenu: (query: Partial<ShopMenuQuery> & { requester: string }) => Promise<unknown>;
} => "listMenu" in binding;

const amount = z.number().nonnegative();
const publishedAmount = amount.nullable().transform((value) => value ?? undefined);

const menuAnswerSchema = z.discriminatedUnion("answer", [
  z.object({
    answer: z.literal("found"),
    items: z.array(
      z.object({
        name: z.string().min(1),
        section: z.string().nullable(),
        sizes: z
          .array(
            z.object({
              size: z.string().nullable(),
              kcal: amount,
              protein: publishedAmount,
              fat: publishedAmount,
              carbohydrate: publishedAmount,
            }),
          )
          .min(1),
      }),
    ),
    source: z.object({ shop: z.string().min(1) }),
    stale: z.boolean(),
  }),
  z.object({ answer: z.literal("choose_shop"), shops: z.array(z.string().min(1)).min(1) }),
  z.object({
    answer: z.literal("not_found"),
    reason: z.string(),
    shop: z.string().optional(),
  }),
  z.object({ answer: z.enum(["pending", "failed"]) }),
]);

const toShopMenuAnswer = (answer: z.output<typeof menuAnswerSchema>): ShopMenuAnswer =>
  match(answer)
    .returnType<ShopMenuAnswer>()
    .with({ answer: "found" }, ({ items, source, stale }) => ({
      type: "found",
      shop: source.shop,
      isStale: stale,
      items: items.map(({ name, section, sizes }) => ({
        name,
        section: section ?? undefined,
        sizes: sizes.map(({ size, kcal, protein, fat, carbohydrate }) => ({
          size: size ?? undefined,
          energyKcal: kcal,
          proteinG: protein,
          fatG: fat,
          carbohydrateG: carbohydrate,
        })),
      })),
    }))
    .with({ answer: "choose_shop" }, ({ shops }) => ({ type: "choose_shop", shops }))
    .with({ answer: "not_found" }, ({ reason, shop }) =>
      reason === "not_on_menu" && shop !== undefined
        ? { type: "not_on_menu", shop }
        : { type: "unavailable" },
    )
    .with({ answer: "pending" }, () => ({ type: "pending" }))
    .with({ answer: "failed" }, () => ({ type: "unavailable" }))
    .exhaustive();
