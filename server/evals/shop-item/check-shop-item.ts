import Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import type { MealCaption } from "../../src/estimation/domain/estimation-provider";
import { sharesWords } from "../../src/estimation/domain/find-shop-dishes/shares-words";
import { identifyDishes } from "../../src/estimation/durable-object/create-estimation-provider/identify-dishes";
import { matchShopItem } from "../../src/estimation/durable-object/create-estimation-provider/match-shop-item";
import { describeLlmCallFailure } from "../describe-llm-call-failure";
import { evalPhotos, readEvalPhoto } from "../photos/eval-photos";
import { missingEvalApiKeyMessage, readEvalApiKey } from "../read-eval-api-key";

const runs = 5;

const menuItemNames = [
  "ザ・見本巻き 三色だれ",
  "見本焼き ZQ",
  "特選見本焼き ZQ",
  "見本焼き ハムチーズ",
  "プレーン見本団子",
  "特製抹茶クリームの見本団子",
  "見本パイ チョコ",
  "見本パイ チョコ いちご",
  "たまごサンド",
  "マルゲリータピザ",
  "チーズ牛丼",
  "ロースカツ丼",
  "ヒレカツ丼",
  "若鶏の唐揚げ定食",
  "海老とアボカドのサラダ",
  "ブレンドコーヒー",
  "アイスコーヒー",
  "カフェラテ（アイス）",
  "カフェラテ（ホット）",
  "プレーンヨーグルト",
  "野菜カレー",
];

const matchCases: readonly {
  writtenText: string;
  item: string;
  size?: string;
  decided: string | undefined;
}[] = [
  { writtenText: "見本カフェのzq", item: "ZQ", decided: undefined },
  {
    writtenText: "見本カフェの見本巻き",
    item: "見本巻き（三色だれ）",
    decided: "ザ・見本巻き 三色だれ",
  },
  {
    writtenText: "見本カフェのハムチーズ",
    item: "ハムチーズ",
    decided: "見本焼き ハムチーズ",
  },
  {
    writtenText: "見本カフェの見本団子 抹茶クリーム",
    item: "見本団子 抹茶クリーム",
    decided: "特製抹茶クリームの見本団子",
  },
  { writtenText: "見本カフェの見本団子", item: "見本団子", decided: undefined },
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
  { writtenText: "見本カフェのカレー", item: "カレー", decided: undefined },
  { writtenText: "見本カフェのチーズカレー", item: "チーズカレー", decided: undefined },
  { writtenText: "見本カフェの牛丼とチーズトースト", item: "牛丼", decided: undefined },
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
    hasSetParts: false,
  },
  {
    caption: { body: "見本食堂の親子丼定食、半分残した", split: undefined },
    bowlServings: 0.5,
    hasSetParts: true,
  },
  {
    caption: { body: "見本食堂。ご飯だけ半分残した", split: undefined },
    bowlServings: undefined,
  },
  {
    caption: {
      body: "見本食堂の親子丼定食。味噌汁だけ残した",
      split: undefined,
    },
    bowlServings: undefined,
  },
  {
    caption: { body: "いただきます", split: undefined },
    bowlServings: undefined,
  },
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
    const { itemName: answered } = reply.value.output;
    const itemName =
      answered !== undefined && sharesWords(asked.item, answered) ? answered : undefined;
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
          ({ shopItem, includedInShopItem }) =>
            (includedInShopItem !== undefined) === (hasSetParts && shopItem === undefined),
        ));
    return passes
      ? undefined
      : `「${caption.body}」で ${JSON.stringify(answered)}（料理: ${dishes.map(({ name, includedInShopItem }) => `${name}${includedInShopItem === undefined ? "" : "*"}`).join("、")}）`;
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
