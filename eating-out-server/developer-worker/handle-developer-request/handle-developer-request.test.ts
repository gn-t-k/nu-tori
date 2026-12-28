import { reset } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, test } from "vitest";
import { seedShop } from "../../src/testing/seed-shop";
import type { ConfiguredKeys } from "../list-held-keys";
import { handleDeveloperRequest } from "./index";

describe("開発者の入口", () => {
  let configured: ConfiguredKeys;
  beforeEach(async () => {
    await reset();
    await seedShop({ name: "テスト食堂", domains: ["group.example"] });
    configured = { stop: "test-stop-key", grow: "test-grow-key" };
  });

  describe("鍵が2つとも置いてあるとき", () => {
    test("止める鍵で止められ、当たった店が返ること", async () => {
      const response = await send("test-stop-key", "stop", {
        target: { scope: "shop", shop: "テスト食堂" },
      });
      expect(response).toEqual({
        status: 200,
        body: { changed: true, affectedShops: ["テスト食堂"] },
      });
      expect(await searchReason()).toBe("stopped");
    });

    test("止める鍵で、値を消すことと巻き添えを見ることができること", async () => {
      expect(await send("test-stop-key", "erase", { shop: "テスト食堂" })).toMatchObject({
        status: 200,
        body: { changed: true },
      });
      expect(await send("test-stop-key", "previewStop", { target: { scope: "service" } })).toEqual({
        status: 200,
        body: { affectedShops: ["テスト食堂"] },
      });
    });

    test("止める鍵では再開できず、止まったままになること", async () => {
      await send("test-stop-key", "stop", { target: { scope: "service" } });
      expect(await send("test-stop-key", "resume", { target: { scope: "service" } })).toMatchObject(
        { status: 403 },
      );
      expect(await searchReason()).toBe("stopped");
    });

    test("増やす鍵で、止めることも再開することもできること", async () => {
      await send("test-grow-key", "stop", { target: { scope: "service" } });
      expect(await send("test-grow-key", "resume", { target: { scope: "service" } })).toMatchObject(
        { status: 200, body: { changed: true } },
      );
      expect(await searchReason()).toBe("not_published");
    });

    test("違う鍵と、長さの違う鍵と、鍵の無い要求を 401 にし、止めないこと", async () => {
      const statuses = await Promise.all(
        ["test-stop-kex", "test-stop-key-longer", "t", undefined].map((key) =>
          send(key, "stop", { target: { scope: "service" } }),
        ),
      );
      expect(statuses.map(({ status }) => status)).toEqual([401, 401, 401, 401]);
      expect(await searchReason()).toBe("not_published");
    });

    test("知らない操作と、形の違う入力を 400 にすること", async () => {
      const responses = [
        await send("test-grow-key", "constructor", {}),
        await send("test-grow-key", "stop", { target: { scope: "shop" } }),
        ...(await Promise.all(
          ["example", "exa mple.example", "group.example:99999"].map((domain) =>
            send("test-grow-key", "stop", { target: { scope: "domain", domain } }),
          ),
        )),
        await send("test-grow-key", "erase", { shop: "" }),
      ];
      expect(responses.map(({ status }) => status)).toEqual([400, 400, 400, 400, 400, 400]);
    });

    test("ドメインを URL の形で渡しても、ホストだけを止めること", async () => {
      expect(
        await send("test-stop-key", "stop", {
          target: { scope: "domain", domain: "GROUP.example/menu" },
        }),
      ).toMatchObject({ status: 200, body: { affectedShops: ["テスト食堂"] } });
    });

    test("ほかの経路を 404 にすること", async () => {
      const response = await handleDeveloperRequest(
        new Request("https://developer.example/"),
        configured,
        exports.DeveloperOperations,
      );
      expect(response.status).toBe(404);
    });
  });

  describe("鍵が置かれていないとき", () => {
    beforeEach(() => {
      configured = { stop: undefined, grow: "" };
    });

    test("空の鍵でも、undefined という字の鍵でも入れないこと", async () => {
      const responses = await Promise.all(
        ["", " ", "undefined", undefined].map((key) =>
          send(key, "stop", { target: { scope: "service" } }),
        ),
      );
      expect(responses.map(({ status }) => status)).toEqual([401, 401, 401, 401]);
    });
  });

  const send = async (key: string | undefined, operation: string, input: unknown) => {
    const response = await handleDeveloperRequest(
      new Request("https://developer.example/operations", {
        method: "POST",
        headers: key === undefined ? {} : { Authorization: `Bearer ${key}` },
        body: JSON.stringify({ operation, input }),
      }),
      configured,
      exports.DeveloperOperations,
    );
    return { status: response.status, body: await response.json() };
  };
});

const searchReason = async (): Promise<string | undefined> => {
  const answer = await exports.default.search({ shop: "テスト食堂", item: "見本丼" });
  return "reason" in answer ? answer.reason : undefined;
};
