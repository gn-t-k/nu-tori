import {
  env,
  introspectWorkflow,
  reset,
  runDurableObjectAlarm,
  runInDurableObject,
} from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, type Mock, type MockInstance, test, vi } from "vitest";
import { mockCreateShopIdentifierOk } from "./anthropic/create-shop-identifier/create-shop-identifier.mock";
import type { SearchAnswer } from "./domain/search-answer";
import type { AnsweredShop, Identification, ShopIdentifier } from "./domain/shop-identifier";
import type { StopTarget } from "./domain/stop-target";
import type { StartedLookup } from "./durable-object/find-unfinished-name-key";
import { getCatalogDurableObject } from "./durable-object/get-catalog-durable-object";
import { abortCatalogDurableObject } from "./testing/abort-catalog-durable-object";
import { countRows } from "./testing/count-rows";
import { interruptBackgroundWork } from "./testing/interrupt-background-work";
import { registerMenu } from "./testing/register-menu";
import { type SeedMenu, seedShop } from "./testing/seed-shop";
import { watchBackgroundWork } from "./testing/watch-background-work";

describe("知らない呼び名の見分け", () => {
  let identify: Mock<ShopIdentifier["identify"]>;
  let logSpy: MockInstance<typeof console.error>;
  beforeEach(async () => {
    await reset();
    vi.useFakeTimers({ toFake: ["Date"], now: noonInJapan });
    logSpy = vi.spyOn(console, "error").mockReturnValue();
    identify = vi.fn<ShopIdentifier["identify"]>().mockResolvedValue(answered([]));
    mockCreateShopIdentifierOk({ identify });
    return () => vi.useRealTimers();
  });

  describe("同時に聞かれたとき", () => {
    test("同じ呼び名なら、書き方が違っても AI を1回だけ呼び、終わるまで pending を返すこと", async () => {
      const held = holdAnswer(identify);
      const words = ["ミホン", "ﾐﾎﾝ", "ミ ホン"].flatMap((name) => [name, name, name]);
      expect(await Promise.all(words.map((word) => search(word)))).toEqual(
        words.map(() => pending),
      );
      held.resolve(answered([sampleShop]));
      expect(await settle("ミホン")).toEqual(notPublished);
      expect(identify).toHaveBeenCalledTimes(1);
    });

    test("6つめの呼び名は pending を返すだけにし、空いてから聞き直されたら見分けること", async () => {
      const held = holdAnswer(identify);
      for (const index of [2, 3, 4, 5]) {
        holdAnswer(identify);
        await startLookingUp(identify, `見本屋${index}`);
      }
      await startLookingUp(identify, "見本屋1");
      expect(await search("みほん")).toEqual(pending);
      expect(identify).toHaveBeenCalledTimes(5);
      held.resolve(answered([]));
      await settle("見本屋2");
      expect(await lookUp("みほん")).toEqual(unknownFor(30));
      expect(identify).toHaveBeenCalledTimes(6);
    });
  });

  describe("止めてあるとき", () => {
    test("止めた名前そのものなら、AI を呼ばずに stopped を返すこと", async () => {
      await stop({ scope: "shop", shop: "見本食堂" });
      expect(await search("見本 食堂")).toEqual(stopped);
      expect(identify).not.toHaveBeenCalled();
    });

    test("止めた店やドメインに当たったら stopped を返し、再開したら AI を呼ばずに返すこと", async () => {
      identify.mockResolvedValue(answered([sampleShop]));
      const targets: StopTarget[] = [
        { scope: "shop", shop: "見本食堂" },
        { scope: "domain", domain: "sample.example" },
      ];
      for (const [index, target] of targets.entries()) {
        await stop(target);
        expect(await lookUp(`みほん${index}`)).toEqual({ ...stopped, shop: "見本食堂" });
        await exports.DeveloperOperations.resume(target);
        expect(await search(`みほん${index}`)).toEqual(notPublished);
      }
      expect(identify).toHaveBeenCalledTimes(targets.length);
    });
  });

  describe("頼んだ人の符号が付いているとき", () => {
    test("1人が1日に30回見分けさせたら、その人にだけ daily_limit を返し、終わった見分けには符号を残さないこと", async () => {
      for (let count = 1; count <= 30; count += 1) {
        await search(`見本屋${count}`, "見本さん");
        await settle(`見本屋${count}`);
      }
      expect(await search("みほん", "見本さん")).toEqual(overDailyLimit);
      expect(await search("みほん", "別の人")).toEqual(pending);
      await settle("みほん");
      expect(await countRows()).toMatchObject({ requester_starts: 2, lookup_requesters: 0 });
    });
  });

  describe("日付が変わって、片付けのアラームが鳴ったとき", () => {
    test("前の日の回数は次の日に、店に当たらなかった呼び名は30日後に消し、当たった呼び名は残すこと", async () => {
      await search("知らない見本屋", "見本さん");
      await settle("知らない見本屋");
      identify.mockResolvedValue(answered([sampleShop]));
      await lookUp("みほん");
      expect(await ringAlarm()).toBe(true);
      expect(await countRows()).toMatchObject({ requester_starts: 1, lookups: 2 });
      vi.advanceTimersByTime(12 * 60 * minute);
      expect(await ringAlarm()).toBe(true);
      expect(await countRows()).toMatchObject({ requester_starts: 0, lookups: 2 });
      vi.advanceTimersByTime(30 * day);
      expect(await ringAlarm()).toBe(true);
      expect(await countRows()).toMatchObject({ lookups: 1, lookup_misses: 0 });
      expect(await ringAlarm()).toBe(false);
    });

    test("消す呼び名が100を超えていても、全部消すこと", async () => {
      await lookUp("知らない見本屋");
      await readRows(
        `WITH RECURSIVE numbers (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM numbers WHERE n < 150) INSERT INTO lookups (name_key, started_at) SELECT 'name' || n, ${Date.now()} FROM numbers`,
      );
      vi.advanceTimersByTime(30 * day);
      await ringAlarm();
      expect(await countRows()).toMatchObject({ lookups: 0 });
    });

    test("途中で切れた見分けの、頼んだ人の符号を消すこと", async () => {
      holdAnswer(identify);
      await search("みほん", "見本さん");
      expect(await countRows()).toMatchObject({ lookup_requesters: 1 });
      vi.advanceTimersByTime(10 * minute);
      await ringAlarm();
      expect(await countRows()).toMatchObject({ lookup_requesters: 0, lookups: 1 });
    });
  });

  describe("時間の上限を過ぎたとき", () => {
    let limit: AbortController;
    let timeoutSpy: MockInstance<typeof AbortSignal.timeout>;
    beforeEach(() => {
      limit = new AbortController();
      timeoutSpy = vi.spyOn(AbortSignal, "timeout").mockReturnValue(limit.signal);
    });

    test("合図を AI の呼び出しに渡し、遅れて来た答えは書かずに失敗と記録すること", async () => {
      const held = holdAnswer(identify);
      const before = await countShopRows();
      await startLookingUp(identify, "みほん");
      expect(timeoutSpy).toHaveBeenCalledWith(120_000);
      expect(identify.mock.calls[0]?.[1]).toBe(limit.signal);
      limit.abort(new DOMException("timed out", "TimeoutError"));
      held.resolve(answered([sampleShop]));
      expect(await settle("みほん")).toEqual(failedFor(1));
      expect(await countShopRows()).toEqual(before);
    });
  });

  describe("見分けの途中で Durable Object が落ちたとき", () => {
    test("聞き直されなくても、AI を呼び直さずに同じ見分けを終えること", async () => {
      const held = holdAnswer(identify);
      await startLookingUp(identify, "みほん");
      await abortCatalogDurableObject();
      held.resolve(answered([sampleShop]));
      await vi.waitFor(async () => expect(await countRows()).toMatchObject({ lookup_shops: 1 }));
      expect(await search("みほん")).toEqual(notPublished);
      expect(identify).toHaveBeenCalledTimes(1);
    });
  });

  describe("AI に聞く段が例外で落ちたとき", () => {
    let introspector: Awaited<ReturnType<typeof introspectWorkflow>>;
    beforeEach(async () => {
      introspector = await introspectWorkflow(env.LOOK_UP_SHOP);
      await introspector.modifyAll((modifier) => modifier.disableRetryDelays());
      return () => introspector.dispose();
    });

    test("1回だけなら、やり直して見分けること", async () => {
      await introspector.modifyAll((modifier) => modifier.mockStepError(askingStep, stepError, 1));
      expect(await lookUp("見本屋")).toEqual(unknownFor(30));
    });

    test("AI の呼び出しが1回だけ例外を投げたら、もう1度聞いて見分けること", async () => {
      identify.mockRejectedValueOnce(new Error("つながらない"));
      identify.mockResolvedValue(answered([sampleShop]));
      expect(await lookUp("みほん")).toEqual(notPublished);
      expect(identify).toHaveBeenCalledTimes(2);
    });

    test("想定していない例外でも失敗と記録し、ログに店の名前を出さないこと", async () => {
      identify.mockRejectedValue(new Error("みほん を読めない"));
      expect(await lookUp("みほん")).toEqual(failedFor(1));
      expect(logSpy.mock.calls).toEqual([
        ["店の見分けに失敗した", expect.objectContaining({ type: "Error" })],
        ["店の見分けに失敗した", expect.objectContaining({ type: "Error" })],
      ]);
      expect(JSON.stringify(logSpy.mock.calls)).not.toMatch(/見本|みほん/u);
    });

    test("2回続いたら、それ以上はやり直さずに失敗と記録すること", async () => {
      await introspector.modifyAll((modifier) => modifier.mockStepError(askingStep, stepError, 2));
      expect(await lookUp("見本屋")).toEqual(failedFor(1));
      expect(identify).not.toHaveBeenCalled();
    });
  });

  describe("Workflow が終わったとき", () => {
    let introspector: Awaited<ReturnType<typeof introspectWorkflow>>;
    beforeEach(async () => {
      introspector = await introspectWorkflow(env.LOOK_UP_SHOP);
      return () => introspector.dispose();
    });

    test("Cloudflare に残る段の返り値に、答えの店の名前を入れないこと", async () => {
      identify.mockResolvedValue(answered([sampleShop]));
      expect(await lookUp("みほん")).toEqual(notPublished);
      const [instance] = await introspector.get();
      expect(await instance?.waitForStepResult(askingStep)).toBe("settled");
    });
  });

  describe("Workflow を作れないとき", () => {
    beforeEach(() => {
      vi.spyOn(env.LOOK_UP_SHOP, "create").mockRejectedValueOnce(new Error("作れない"));
    });

    test("始めてから10分は pending を返し、10分たったら切れたとみなして始め直すこと", async () => {
      expect(await search("みほん")).toEqual(pending);
      vi.advanceTimersByTime(10 * minute - 1);
      expect(await search("みほん")).toEqual(pending);
      expect(await countRows()).toMatchObject({ lookups: 1 });
      expect(logSpy.mock.calls).toMatchObject([["裏の作業を始められなかった", { type: "Error" }]]);
      vi.advanceTimersByTime(1);
      expect(await lookUp("みほん")).toEqual(unknownFor(30));
    });
  });

  describe("始めた見分けの Workflow が、遅れて動いたとき", () => {
    beforeEach(async () => {
      vi.spyOn(env.LOOK_UP_SHOP, "create").mockRejectedValueOnce(new Error("まだ動かない"));
      await search("みほん");
    });

    test("同じ呼び名の新しい見分けが始まっていたら、AI を呼ばずに終えること", async () => {
      vi.advanceTimersByTime(10 * minute);
      const held = holdAnswer(identify);
      await startLookingUp(identify, "みほん");
      await runLookup(firstLookup);
      expect(identify).toHaveBeenCalledTimes(1);
      held.resolve(answered([sampleShop]));
      expect(await settle("みほん")).toEqual(notPublished);
    });

    test("始めたあとに止められていたら、AI を呼ばずに見分けの記録を消すこと", async () => {
      await stop({ scope: "shop", shop: "みほん" });
      await runLookup(firstLookup);
      expect(identify).not.toHaveBeenCalled();
      expect(await countRows()).toMatchObject({ lookups: 0, lookup_misses: 0, ai_calls: 0 });
    });
  });

  describe("終わった見分けが、もう1度動いたとき", () => {
    test("店が見つかっていたら、AI を呼び直さず、記録を変えないこと", async () => {
      identify.mockResolvedValue(answered([sampleShop]));
      await lookUp("みほん");
      const before = await countRows();
      await runFirstLookupAgain();
      expect(identify).toHaveBeenCalledTimes(1);
      expect(await countRows()).toEqual(before);
    });

    test("店が見つからなかったと書いてあれば、AI を呼び直さず、記録を変えないこと", async () => {
      await lookUp("みほん");
      const before = await countRows();
      await runFirstLookupAgain();
      expect(identify).toHaveBeenCalledTimes(1);
      expect(await countRows()).toEqual(before);
    });
  });

  describe("見分けが途中で消えたとき", () => {
    beforeEach(() => interruptLookup(identify, "みほん"));

    test("次に聞かれたときに、もう1回だけ見分けること", async () => {
      identify.mockResolvedValue(answered([sampleShop]));
      expect(await lookUp("みほん")).toEqual(notPublished);
      expect(identify).toHaveBeenCalledTimes(2);
    });

    test("2回切れたら、1日たつまで呼び直さないこと", async () => {
      await interruptLookup(identify, "みほん");
      expect(await search("みほん")).toEqual({
        ...failedFor(1),
        retryAfterSeconds: (day - 10 * minute) / 1000,
      });
      expect(identify).toHaveBeenCalledTimes(2);
      vi.advanceTimersByTime(day);
      expect(await lookUp("みほん")).toEqual(unknownFor(30));
    });

    test("やり直しも1日の上限に数えること", async () => {
      await seedAiCalls(98);
      await interruptLookup(identify, "見本屋");
      expect(await search("みほん")).toEqual({
        ...overDailyLimit,
        retryAfterSeconds: (day / 2 - 20 * minute) / 1000,
      });
      expect(identify).toHaveBeenCalledTimes(2);
    });
  });

  describe("登録済みの店に当たったとき", () => {
    beforeEach(async () => {
      await seedShop({ name: "見本カフェ", domains: ["cafe.example"], menus: [sampleMenu] });
      await seedShop({ name: "見本食堂", calledNames: ["みほ"], menus: [sampleMenu] });
    });

    test("字の幅が違う答えでも同じ店として呼び名を覚え、次から AI を呼ばずに値を返すこと", async () => {
      identify.mockResolvedValue(answered([{ name: "見本 ｶﾌｪ", domains: ["new.example"] }]));
      const { shops, shop_domains } = await countRows();
      const answers = [await lookUp("カフェ"), await search("ｶﾌｪ")];
      expect(answers).toMatchObject([foundAt("見本カフェ"), foundAt("見本カフェ")]);
      expect(identify).toHaveBeenCalledTimes(1);
      expect(await countRows()).toMatchObject({ shops, shop_domains });
    });

    test("開発者が確かめた呼び名を正式な名前として答えられても、新しい店を作らないこと", async () => {
      identify.mockResolvedValue(answered([{ name: "みほ", domains: [] }]));
      expect(await lookUp("みほん")).toMatchObject(foundAt("見本食堂"));
    });

    test("AI には、公式のドメインがある店の正式な名前と、字をそろえた呼び名だけを渡すこと", async () => {
      await lookUp("カフェ 駅前店");
      expect(identify).toHaveBeenCalledWith(
        { registeredNames: ["見本カフェ"], words: "カフェ駅前店" },
        expect.any(AbortSignal),
      );
    });
  });

  describe("登録の無い1店に当たったとき", () => {
    beforeEach(() => {
      identify.mockResolvedValue(answered([sampleShop]));
    });

    test("店・ドメイン・呼び名を足し、どちらの名前でも表が無い店として答えること", async () => {
      const answers = [await lookUp("みほん"), await search("見本食堂")];
      expect(answers).toEqual([notPublished, notPublished]);
      expect(identify).toHaveBeenCalledTimes(1);
      expect(await readRows("SELECT domain, evidence FROM shop_domains")).toEqual([
        { domain: "www.sample.example", evidence: "model" },
      ]);
    });

    test("保存の途中で失敗したら、店もドメインも残さず、店の名前を出さずに失敗と記録すること", async () => {
      const before = await countShopRows();
      await readRows(
        "CREATE TRIGGER fail_name BEFORE INSERT ON shop_names BEGIN SELECT RAISE(ABORT, 'わざと失敗させる'); END",
      );
      expect(await lookUp("みほん")).toEqual(failedFor(1));
      expect(await countShopRows()).toEqual(before);
      expect(logSpy.mock.calls).toMatchObject([["店の見分けに失敗した", { type: "Error" }]]);
      expect(JSON.stringify(logSpy.mock.calls)).not.toMatch(/見本|みほん/u);
    });
  });

  describe("見分けているあいだに、聞かれた言葉を正式な名前とする店が登録されたとき", () => {
    test("AI の答えでなく、登録した店を返すこと", async () => {
      const held = holdAnswer(identify);
      await search("みほん");
      await seedShop({ name: "みほん", menus: [sampleMenu] });
      held.resolve(answered([sampleShop]));
      await vi.waitFor(async () => expect(await countRows()).toMatchObject({ lookup_shops: 1 }));
      expect(await search("みほん")).toMatchObject(foundAt("みほん"));
    });
  });

  describe("AI が、別の店の正式な名前を、登録済みの店の呼び名として誤って覚えたとき", () => {
    beforeEach(async () => {
      await seedShop({ name: "見本屋", domains: ["ya.example"], menus: [sampleMenu] });
      identify.mockResolvedValueOnce(answered([wrongShop]));
      await lookUp("見本屋レストラン");
    });

    test("別の聞き方に正しく答えられたら、誤って覚えた店の値を返さないこと", async () => {
      expect(await search("見本屋レストラン")).toMatchObject(foundAt("見本屋"));
      identify.mockResolvedValue(answered([restaurant]));
      const answers = [await lookUp("見本屋レス"), await search("見本屋レストラン")];
      expect(answers).toEqual([restaurantNotPublished, restaurantNotPublished]);
    });

    test("別の聞き方に2店を答えられたら、1店にまとめずに選ばせること", async () => {
      identify.mockResolvedValue(answered([wrongShop, restaurant]));
      expect(await lookUp("見本屋レス")).toEqual({
        answer: "choose_shop",
        shops: ["見本屋", "見本屋レストラン"],
      });
    });

    test("開発者がその名前の店を登録でき、登録した店の値を返すこと", async () => {
      expect(await register("見本屋レストラン", [])).toMatchObject({ result: "registered" });
      expect(await search("見本屋レストラン")).toMatchObject(foundAt("見本屋レストラン"));
    });

    test("開発者がその名前を呼び名にして登録でき、登録した店の値を返すこと", async () => {
      expect(await register("見本屋食堂", ["見本屋レストラン"])).toMatchObject({
        result: "registered",
      });
      expect(await search("見本屋レストラン")).toMatchObject(foundAt("見本屋食堂"));
    });

    test("誤って覚えた先の店が止まっていても、開発者がその名前の店を登録できること", async () => {
      await stop({ scope: "shop", shop: "見本屋" });
      expect(await register("見本屋レストラン", [])).toMatchObject({ result: "registered" });
    });

    test("開発者がその名前を止めたり消したりしても、登録済みの店の値を残すこと", async () => {
      await exports.DeveloperOperations.erase("見本屋レストラン");
      expect(await search("見本屋")).toMatchObject(foundAt("見本屋"));
      expect(await search("見本屋レストラン")).toEqual({ ...stopped, shop: "見本屋" });
    });

    test("ほかの理由で登録を断ったら、覚えた呼び名を消さないこと", async () => {
      const before = await countRows();
      expect(await register("見本屋食堂", ["見本屋レストラン", "見本屋"])).toEqual({
        result: "refused",
        failure: { reason: "name_of_another_shop", names: ["見本屋"] },
      });
      expect(await countRows()).toEqual(before);
    });
  });

  describe("AI が足しただけの店の名前を、開発者が別の店の呼び名として登録したとき", () => {
    beforeEach(async () => {
      identify.mockResolvedValueOnce(answered([restaurant]));
      await lookUp("見本屋レス");
      identify.mockResolvedValueOnce(answered([restaurant, otherShop]));
      await lookUp("見本屋カフェ");
      await register("見本屋食堂", ["見本屋レストラン"]);
    });

    test("足しただけの店でなく、登録した店の値を返すこと", async () => {
      expect(await search("見本屋レストラン")).toMatchObject(foundAt("見本屋食堂"));
      expect(await readRows("SELECT name FROM shops ORDER BY id")).toEqual([
        { name: "見本カフェ" },
        { name: "見本屋食堂" },
      ]);
    });

    test("その店に当てていた呼び名は、古い記録で答えずに見分け直すこと", async () => {
      identify.mockResolvedValue(answered([{ name: "見本屋食堂", domains: [] }]));
      const answers = [await lookUp("見本屋レス"), await lookUp("見本屋カフェ")];
      expect(answers).toMatchObject([foundAt("見本屋食堂"), foundAt("見本屋食堂")]);
    });

    test("古い記録を、途中で切れた見分けに数えないこと", async () => {
      await interruptLookup(identify, "見本屋レス");
      expect(await lookUp("見本屋レス")).toEqual(unknownFor(30));
    });
  });

  describe("AI が足した店に、別の会社のドメインを付けていたとき", () => {
    test("そのドメインが止まっていても、開発者がその店を登録でき、登録した店の値を返すこと", async () => {
      identify.mockResolvedValue(answered([{ name: "見本食堂", domains: ["stranger.example"] }]));
      await lookUp("みほん");
      await stop({ scope: "domain", domain: "stranger.example" });
      expect(await register("見本食堂", [])).toMatchObject({ result: "registered" });
      expect(await search("見本食堂")).toMatchObject(foundAt("見本食堂"));
    });
  });

  describe("AI が覚えた呼び名を、開発者が同じ店の呼び名として登録したとき", () => {
    test("開発者が確かめた呼び名に替わること", async () => {
      identify.mockResolvedValue(answered([sampleShop]));
      await lookUp("みほん");
      await register("見本食堂", ["みほん"]);
      expect(await readRows("SELECT name_key, evidence FROM shop_names")).toEqual([
        { name_key: "みほん", evidence: "developer" },
      ]);
    });
  });

  describe("2店以上に当たったとき", () => {
    test("登録の無い店も含めて choose_shop を返し続け、選んだ名前では AI を呼ばないこと", async () => {
      await seedShop({ name: "見本カフェ", menus: [sampleMenu] });
      identify.mockResolvedValue(answered([sampleShop, otherShop]));
      expect(await lookUp("みほん")).toEqual(chooseShop);
      expect(await search("見本カフェ")).toMatchObject({ answer: "found" });
      expect(await search("見本食堂")).toEqual(notPublished);
      vi.advanceTimersByTime(365 * day);
      expect(await search("みほん")).toEqual(chooseShop);
      expect(identify).toHaveBeenCalledTimes(1);
    });

    test("同じ店を2つの書き方で答えられたら、1店として扱うこと", async () => {
      identify.mockResolvedValue(answered([sampleShop, { name: "見本 食堂", domains: [] }]));
      expect(await lookUp("みほん")).toEqual(notPublished);
    });
  });

  describe("当たる店が無いとき", () => {
    test("30日は AI を呼ばずに unknown_shop を返し、30日たったら見分け直すこと", async () => {
      expect(await lookUp("見本屋")).toEqual(unknownFor(30));
      vi.advanceTimersByTime(29 * day);
      expect(await search("見本屋")).toEqual(unknownFor(1));
      expect(identify).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(day);
      expect(await lookUp("見本屋")).toEqual(unknownFor(30));
    });
  });

  describe("店の名前として読めない答えが混ざったとき", () => {
    test("残った店に決めず、失敗と記録すること", async () => {
      identify.mockResolvedValue(
        answered([sampleShop, { name: "https://evil.example/", domains: [] }]),
      );
      const before = await countShopRows();
      expect(await lookUp("みほん")).toEqual(failedFor(1));
      expect(await countShopRows()).toEqual(before);
    });
  });

  describe("AI の呼び出しが失敗したとき", () => {
    test("1日、2日、4日と間を空け、うまくいけば店を返すこと", async () => {
      identify.mockResolvedValue(failed);
      for (const days of [1, 2, 4]) {
        expect(await lookUp("みほん")).toEqual(failedFor(days));
        vi.advanceTimersByTime(days * day);
      }
      identify.mockResolvedValue(answered([sampleShop]));
      expect(await lookUp("みほん")).toEqual(notPublished);
    });
  });

  describe("覚えた呼び名を忘れさせたとき", () => {
    test("見分けの記録ごと消し、次に聞かれたら見分け直した店を返すこと", async () => {
      await seedShop({ name: "見本食堂", menus: [sampleMenu] });
      await seedShop({ name: "見本カフェ", domains: ["cafe.example"], menus: [sampleMenu] });
      identify.mockResolvedValue(answered([otherShop]));
      expect(await lookUp("みほん")).toMatchObject(foundAt("見本カフェ"));
      expect(await forgetName("み ほん")).toEqual({ result: "forgotten" });
      expect(await countRows()).toMatchObject({ shop_names: 0, lookups: 0, lookup_shops: 0 });
      identify.mockResolvedValue(answered([sampleShop]));
      expect(await lookUp("みほん")).toMatchObject(foundAt("見本食堂"));
    });

    test("2つの店を並べた呼び名と、見つからなかった呼び名も、見分け直せるようにすること", async () => {
      identify.mockResolvedValueOnce(answered([sampleShop, otherShop]));
      await lookUp("みほん");
      await lookUp("見本屋");
      expect([await forgetName("みほん"), await forgetName("見本屋")]).toEqual([
        { result: "forgotten" },
        { result: "forgotten" },
      ]);
      expect([await search("みほん"), await search("見本屋")]).toEqual([pending, pending]);
    });

    test("ほかの呼び名の見分けを消さないこと", async () => {
      identify.mockResolvedValue(answered([sampleShop]));
      await lookUp("みほん");
      await lookUp("みほ");
      await forgetName("みほん");
      expect(await search("みほ")).toEqual(notPublished);
      expect(await countRows()).toMatchObject({ shop_names: 1, lookups: 1, lookup_shops: 1 });
    });

    test("AI が足した店の正式な名前なら、店ごと消し、どの呼び名も見分け直せるようにすること", async () => {
      await lookUp("見本食堂");
      identify.mockResolvedValue(answered([sampleShop]));
      await lookUp("みほん");
      expect(await forgetName("見本 食堂")).toEqual({ result: "forgotten" });
      expect(await countRows()).toMatchObject({ lookups: 0, lookup_misses: 0 });
      expect(await countShopRows()).toEqual({
        shops: 0,
        shop_domains: 0,
        shop_names: 0,
        lookup_shops: 0,
      });
      expect([await search("見本食堂"), await search("みほん")]).toEqual([pending, pending]);
    });

    test("開発者の店の正式な名前と、開発者が登録した呼び名は、消さずに断ること", async () => {
      await seedShop({ name: "見本食堂", calledNames: ["みほん"], menus: [sampleMenu] });
      await seedShop({ name: "見本カフェ", domains: ["cafe.example"] });
      const before = await countRows();
      expect([
        await forgetName("見本 食堂"),
        await forgetName("見本カフェ"),
        await forgetName("み ほん"),
      ]).toEqual([
        { result: "refused", reason: "formal_name" },
        { result: "refused", reason: "formal_name" },
        { result: "refused", reason: "registered_name" },
      ]);
      expect(await countRows()).toEqual(before);
    });

    test("覚えていない呼び名は、覚えていないと答えること", async () => {
      expect(await forgetName("みほん")).toEqual({ result: "unknown_name" });
    });
  });

  describe("見分けているあいだに、その呼び名を忘れさせたとき", () => {
    let held: ReturnType<typeof holdAnswer>;
    let finishWork: () => Promise<void>;
    beforeEach(async () => {
      finishWork = await watchBackgroundWork();
      held = holdAnswer(identify);
      await startLookingUp(identify, "みほん");
      await forgetName("みほん");
    });

    test("届いた店を覚えず、次に聞かれたら見分け直すこと", async () => {
      held.resolve(answered([sampleShop]));
      await finishWork();
      expect(await countRows()).toMatchObject({ shops: 0, shop_names: 0, lookups: 0 });
      expect(logSpy).not.toHaveBeenCalled();
      expect(await lookUp("みほん")).toEqual(unknownFor(30));
    });

    test("失敗も記録しないこと", async () => {
      held.resolve(failed);
      await finishWork();
      expect(await countRows()).toMatchObject({ lookups: 0, lookup_misses: 0 });
      expect(await search("みほん")).toEqual(pending);
    });

    test("消した記録と同じ番号が別の呼び名に付いても、その呼び名の結果にしないこと", async () => {
      const heldOther = holdAnswer(identify);
      await startLookingUp(identify, "見本屋");
      held.resolve(answered([sampleShop]));
      heldOther.resolve(answered([]));
      await finishWork();
      expect(await settle("見本屋")).toEqual(unknownFor(30));
      expect(await countRows()).toMatchObject({ shops: 0, lookup_shops: 0 });
    });

    test("同じ呼び名をすぐ聞き直されて同じ番号が付いても、忘れさせた見分けの答えを使わないこと", async () => {
      vi.advanceTimersByTime(1);
      const heldAgain = holdAnswer(identify);
      await startLookingUp(identify, "みほん");
      held.resolve(answered([sampleShop]));
      await vi.waitFor(async () => expect(await countRows()).toMatchObject({ ai_call_usages: 1 }));
      expect(await search("みほん")).toEqual(pending);
      heldAgain.resolve(answered([]));
      await finishWork();
      expect(await search("みほん")).toEqual(unknownFor(30));
    });
  });

  describe("1日の上限まで見分けたとき", () => {
    beforeEach(() => seedAiCalls(99));

    test("日本時間の翌日まで新しい見分けを断り、もう見分けた呼び名と登録済みの店には答えること", async () => {
      await seedShop({ name: "見本食堂", menus: [sampleMenu] });
      expect(await lookUp("見本屋")).toEqual(unknownFor(30));
      expect(await search("みほん")).toEqual(overDailyLimit);
      expect(await search("見本屋")).toEqual(unknownFor(30));
      expect(await search("見本食堂")).toMatchObject({ answer: "found" });
      expect(identify).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(day / 2);
      expect(await lookUp("みほん")).toEqual(unknownFor(30));
    });

    test("残り1回のときに2つを同時に聞かれたら、AI を1回だけ呼び、もう1つは断ること", async () => {
      expect(await Promise.all(["見本屋", "みほん"].map((shop) => search(shop)))).toEqual([
        pending,
        pending,
      ]);
      const answers = await Promise.all(["見本屋", "みほん"].map(settle));
      expect(answers).toEqual(expect.arrayContaining([unknownFor(30), overDailyLimit]));
      expect(identify).toHaveBeenCalledTimes(1);
    });
  });

  describe("AI を呼んだとき", () => {
    beforeEach(async () => {
      const introspector = await introspectWorkflow(env.LOOK_UP_SHOP);
      await introspector.modifyAll((modifier) => modifier.disableRetryDelays());
      return () => introspector.dispose();
    });

    test("時刻・目的・モデル・トークンの数を残し、答えが来なかった呼び出しも、やり直しの分まで残すこと", async () => {
      await lookUp("見本屋");
      identify.mockRejectedValue(new Error("つながらない"));
      await lookUp("みほん");
      expect(
        await readRows(
          "SELECT purpose, model, called_at, input_tokens, output_tokens FROM ai_calls LEFT JOIN ai_call_usages ON ai_call_id = id ORDER BY id",
        ),
      ).toEqual([
        { ...aiCall, input_tokens: 1200, output_tokens: 80 },
        { ...aiCall, input_tokens: null, output_tokens: null },
        { ...aiCall, input_tokens: null, output_tokens: null },
      ]);
    });
  });
});

describe("AI の鍵が置かれていないとき", () => {
  beforeEach(() => reset());

  test("知らない呼び名には、止めてあっても unknown_shop を返し、何も記録しないこと", async () => {
    const before = await countRows();
    await stop({ scope: "shop", shop: "見本屋" });
    expect([await search("みほん"), await search("見本屋")]).toEqual([
      unknownFor(30),
      unknownFor(30),
    ]);
    expect(await countRows()).toEqual(before);
  });
});

const minute = 60_000;
const day = 86_400_000;
const askingStep = { name: "AI に聞いて店を書く" };
const stepError = new Error("切れた");
const noonInJapan = new Date("2040-10-08T12:00:00+09:00");
const firstLookup: StartedLookup = { lookupId: 1, startedAt: noonInJapan.getTime() };
const pending = { answer: "pending", retryAfterSeconds: 60 };
const stopped = { answer: "not_found", reason: "stopped", retryAfterSeconds: null };
const overDailyLimit = {
  answer: "failed",
  reason: "daily_limit",
  retryAfterSeconds: 12 * 3600,
};
const notPublished = {
  answer: "not_found",
  reason: "not_published",
  shop: "見本食堂",
  retryAfterSeconds: 86_400,
};
const restaurantNotPublished = { ...notPublished, shop: "見本屋レストラン" };
const chooseShop = { answer: "choose_shop", shops: ["見本カフェ", "見本食堂"] };
const aiCall = {
  purpose: "identify_shop",
  model: "claude-sonnet-5-6",
  called_at: noonInJapan.getTime(),
};
const sampleShop: AnsweredShop = { name: "見本食堂", domains: ["www.sample.example"] };
const otherShop: AnsweredShop = { name: "見本カフェ", domains: ["cafe.example"] };
const wrongShop: AnsweredShop = { name: "見本屋", domains: ["ya.example"] };
const restaurant: AnsweredShop = { name: "見本屋レストラン", domains: ["restaurant.example"] };
const sampleMenu: SeedMenu = {
  readAt: "2040-10-07T00:00:00Z",
  items: [{ name: "見本丼", sizes: [{ size: null, kcal: 700 }] }],
};

const foundAt = (shop: string) => ({ answer: "found", source: { shop } });
const unknownFor = (days: number) => ({
  answer: "not_found",
  reason: "unknown_shop",
  retryAfterSeconds: days * 86_400,
});
const failedFor = (days: number) => ({
  answer: "failed",
  reason: "source_error",
  retryAfterSeconds: days * 86_400,
});

const answered = (shops: AnsweredShop[]): Identification => ({
  result: "answered",
  shops,
  usage: { inputTokens: 1200, outputTokens: 80 },
});

const failed: Identification = { result: "failed", errorType: "test", usage: undefined };

const holdAnswer = (identify: Mock<ShopIdentifier["identify"]>) => {
  const held = Promise.withResolvers<Identification>();
  identify.mockReturnValueOnce(held.promise);
  return held;
};

const search = async (shop: string, requester?: string): Promise<SearchAnswer> =>
  exports.default.search({
    shop,
    item: "見本丼",
    ...(requester === undefined ? {} : { requester }),
  });

const ringAlarm = () => runDurableObjectAlarm(getCatalogDurableObject(env));

const settle = async (shop: string): Promise<SearchAnswer> => {
  const answer = await search(shop);
  return answer.answer === "pending" ? settle(shop) : answer;
};

const lookUp = async (shop: string): Promise<SearchAnswer> => {
  expect(await search(shop)).toEqual(pending);
  return settle(shop);
};

const startLookingUp = async (
  identify: Mock<ShopIdentifier["identify"]>,
  shop: string,
): Promise<void> => {
  const callCount = identify.mock.calls.length;
  expect(await search(shop)).toEqual(pending);
  await vi.waitFor(() => expect(identify).toHaveBeenCalledTimes(callCount + 1));
};

const interruptLookup = (identify: Mock<ShopIdentifier["identify"]>, shop: string): Promise<void> =>
  interruptBackgroundWork(env.LOOK_UP_SHOP, async () => {
    holdAnswer(identify);
    await startLookingUp(identify, shop);
  });

const runLookup = async (started: StartedLookup): Promise<void> => {
  const instance = await env.LOOK_UP_SHOP.create({ params: started });
  await vi.waitFor(async () =>
    expect(await instance.status()).toMatchObject({ status: "complete" }),
  );
};

const runFirstLookupAgain = async (): Promise<void> => {
  await runLookup(firstLookup);
  await getCatalogDurableObject(env).recordLookupFailure(firstLookup);
};

const stop = (target: StopTarget) => exports.DeveloperOperations.stop(target, "requested");

const forgetName = (name: string) => exports.DeveloperOperations.forgetName(name);

const register = (shop: string, calledNames: string[]) =>
  registerMenu({ shop, calledNames, url: "https://registered.example/menu", kcal: 800 });

const seedAiCalls = async (count: number): Promise<void> => {
  await readRows(
    `WITH RECURSIVE numbers (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM numbers WHERE n < ${count}) INSERT INTO ai_calls (purpose, model, called_at) SELECT 'identify_shop', 'test-model', ${Date.now()} FROM numbers`,
  );
};

const countShopRows = async () => {
  const { shops, shop_domains, shop_names, lookup_shops } = await countRows();
  return { shops, shop_domains, shop_names, lookup_shops };
};

const readRows = (query: string) =>
  runInDurableObject(getCatalogDurableObject(env), (_, { storage }) =>
    storage.sql.exec(query).toArray(),
  );
