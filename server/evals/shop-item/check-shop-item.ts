import Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import type { MealCaption } from "../../src/estimation/domain/estimation-provider";
import { identifyDishes } from "../../src/estimation/durable-object/create-estimation-provider/identify-dishes";
import { matchShopItem } from "../../src/estimation/durable-object/create-estimation-provider/match-shop-item";
import { describeLlmCallFailure } from "../describe-llm-call-failure";
import { evalPhotos, readEvalPhoto } from "../photos/eval-photos";
import { missingEvalApiKeyMessage, readEvalApiKey } from "../read-eval-api-key";

const runs = 5;

const menuItemNames = [
  "THE 見本ドッグ 3種のチーズソース",
  "見本ホットサンド BLT",
  "プレミアム見本サンド BLT",
  "見本ホットサンド ハムチーズ",
  "見本チョコクロ",
  "見本チョコクロ いちご",
  "たまごサンド",
  "マルゲリータピザ",
  "とろけるチーズ牛丼",
  "ロースカツ丼",
  "ヒレカツ丼",
  "若鶏の唐揚げ定食",
  "海老とアボカドのサラダ",
  "ブレンドコーヒー",
  "アイスコーヒー",
  "カフェラテ（アイス）",
  "カフェラテ（ホット）",
  "プレーンヨーグルト",
];

const matchCases: readonly {
  writtenText: string;
  item: string;
  size?: string;
  decided: string | undefined;
}[] = [
  { writtenText: "見本カフェのblt", item: "BLT", decided: undefined },
  {
    writtenText: "見本カフェの見本ドッグ",
    item: "ホットドッグ（チーズソース）",
    decided: "THE 見本ドッグ 3種のチーズソース",
  },
  {
    writtenText: "見本カフェのハムチーズ",
    item: "ハムチーズ",
    decided: "見本ホットサンド ハムチーズ",
  },
  { writtenText: "見本カフェでマルゲリータ", item: "マルゲリータ", decided: "マルゲリータピザ" },
  {
    writtenText: "見本カフェのエビアボカドサラダ",
    item: "エビアボカドサラダ",
    decided: "海老とアボカドのサラダ",
  },
  { writtenText: "昼は見本カフェで牛丼", item: "牛丼", decided: undefined },
  { writtenText: "見本カフェのカツ丼", item: "カツ丼", decided: undefined },
  { writtenText: "見本カフェで唐揚げ", item: "唐揚げ", decided: undefined },
  { writtenText: "見本カフェのカフェラテ L", item: "カフェラテ", size: "L", decided: undefined },
  { writtenText: "見本カフェでナポリタン", item: "ナポリタン", decided: undefined },
  { writtenText: "見本カフェのツナサンド", item: "ツナサンド", decided: undefined },
];

const photoCases: readonly {
  caption: MealCaption;
  bowlServings: number | undefined;
  hasSetParts?: boolean;
}[] = [
  {
    caption: { body: "見本食堂で", split: undefined },
    bowlServings: 1,
  },
  {
    caption: { body: "見本食堂の親子丼定食、半分残した", split: undefined },
    bowlServings: 0.5,
    hasSetParts: true,
  },
  { caption: { body: "見本食堂。ご飯だけ半分残した", split: undefined }, bowlServings: undefined },
  { caption: { body: "いただきます", split: undefined }, bowlServings: undefined },
  {
    caption: { body: "見本食堂の親子丼、おいしかった", split: undefined },
    bowlServings: 1,
    hasSetParts: false,
  },
];

const apiKey = readEvalApiKey();
if (apiKey === undefined) {
  console.error(missingEvalApiKeyMessage);
  process.exit(1);
}
const client = new Anthropic({ apiKey, maxRetries: 2 });
const userId = "eval-shop-item";
const signal = new AbortController().signal;

const matchResults = matchCases.flatMap(({ decided, size, ...asked }) =>
  Array.from({ length: runs }, async () => {
    const reply = await matchShopItem(client, userId, { ...asked, size, menuItemNames }, signal);
    if (R.isFailure(reply)) return describeLlmCallFailure(reply.error);
    const { itemName } = reply.value.output;
    return itemName === decided
      ? undefined
      : `「${asked.writtenText}」で ${decided ?? "決めない"} のはずが ${itemName ?? "決めない"}`;
  }),
);

const photos = [readEvalPhoto(evalPhotos.oyakodon)];
const photoResults = photoCases.flatMap(({ caption, bowlServings, hasSetParts }) =>
  Array.from({ length: runs }, async () => {
    const reply = await identifyDishes(
      client,
      userId,
      { photos, target: { type: "meal", caption }, personalNotes: [], asksShopItem: true },
      signal,
    );
    if (R.isFailure(reply)) return describeLlmCallFailure(reply.error);
    const { dishes } = reply.value.output;
    const answered = dishes.flatMap(({ shopItem }) => shopItem ?? []);
    const bowl = answered.find(({ item }) => item.includes("親子丼"));
    const passes =
      bowl?.servings === bowlServings &&
      (hasSetParts === undefined ||
        dishes.every(
          ({ shopItem, isPartOfShopSet }) =>
            isPartOfShopSet === (hasSetParts && shopItem === undefined),
        ));
    return passes
      ? undefined
      : `「${caption.body}」で ${JSON.stringify(answered)}（料理: ${dishes.map(({ name, isPartOfShopSet }) => `${name}${isPartOfShopSet === true ? "*" : ""}`).join("、")}）`;
  }),
);

const results = await Promise.all([...matchResults, ...photoResults]);
const failures = results.filter((result) => result !== undefined);
for (const failure of failures) {
  console.log(`× ${failure}`);
}
console.log(`${results.length - failures.length}/${results.length} 回が期待どおり`);
if (failures.length > 0) {
  process.exit(1);
}
