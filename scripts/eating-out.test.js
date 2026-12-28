"use strict";

const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { createServer } = require("node:http");
const { join } = require("node:path");
const { describe, it, before, after, beforeEach } = require("node:test");

const KEYS = { NU_TORI_EATING_OUT_STOP_KEY: "stop-key", NU_TORI_EATING_OUT_GROW_KEY: "grow-key" };

describe("外食サーバーを止めるコマンド", () => {
  let server;
  let requests;
  let reply;
  before(async () => {
    server = createServer(async (request, response) => {
      let body = "";
      for await (const chunk of request) body += chunk;
      requests.push({ path: request.url, authorization: request.headers.authorization, body: JSON.parse(body) });
      response.writeHead(reply.status).end(JSON.stringify(reply.body));
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  });
  after(() => server.close());
  beforeEach(() => {
    requests = [];
    reply = { status: 200, body: { changed: true, affectedShops: ["テスト食堂"] } };
  });

  const run = (args, keys = KEYS) =>
    new Promise((resolve) => {
      const child = spawn(process.execPath, [join(__dirname, "eating-out"), ...args], {
        env: { PATH: process.env.PATH, NU_TORI_EATING_OUT_DEVELOPER_ORIGIN: `http://127.0.0.1:${server.address().port}`, ...keys },
      });
      const output = { stdout: "", stderr: "" };
      child.stdout.on("data", (chunk) => (output.stdout += chunk));
      child.stderr.on("data", (chunk) => (output.stderr += chunk));
      child.on("close", (status) => resolve({ status, ...output }));
    });

  describe("止める・消すとき", () => {
    it("止める鍵で送り、変えたことと当たった店を出すこと", async () => {
      const result = await run(["stop", "テスト食堂", "--env", "development"]);
      assert.deepEqual(requests, [
        {
          path: "/operations",
          authorization: "Bearer stop-key",
          body: { operation: "stop", input: { target: { scope: "shop", shop: "テスト食堂" } } },
        },
      ]);
      assert.equal(result.stdout, "development テスト食堂: 止めた\n当たる店 1件: テスト食堂\n");
      assert.equal(result.status, 0, result.stderr);
    });

    it("ドメインと全体の停止を、それぞれの単位で送ること", async () => {
      await run(["stop-site", "group.example", "--env", "production"]);
      await run(["stop-all", "--env", "production"]);
      assert.deepEqual(
        requests.map(({ body }) => body.input.target),
        [{ scope: "domain", domain: "group.example" }, { scope: "service" }],
      );
    });

    it("増やす鍵しか無ければ、増やす鍵で送ること", async () => {
      await run(["stop-all", "--env", "development"], { NU_TORI_EATING_OUT_GROW_KEY: "grow-key" });
      assert.equal(requests[0].authorization, "Bearer grow-key");
    });

    it("erase は、同じ店を --confirm に書くまで送らないこと", async () => {
      const missing = await run(["erase", "テスト食堂", "--env", "production"]);
      const different = await run(["erase", "テスト食堂", "--env", "production", "--confirm", "見本亭"]);
      assert.deepEqual([missing.status, different.status, requests.length], [1, 1, 0]);
      assert.match(missing.stderr, /production の「テスト食堂」/u);
      await run(["erase", "テスト食堂", "--env", "production", "--confirm", "テスト食堂"]);
      assert.deepEqual(requests[0].body, { operation: "erase", input: { shop: "テスト食堂" } });
    });
  });

  describe("--dry-run を付けたとき", () => {
    it("erase でも、当たる店を見るだけの操作を送ること", async () => {
      reply.body = { affectedShops: ["テスト食堂", "見本亭"] };
      const result = await run(["erase", "テスト食堂", "--env", "production", "--dry-run"]);
      assert.deepEqual(requests[0].body, { operation: "previewStop", input: { target: { scope: "shop", shop: "テスト食堂" } } });
      assert.match(result.stdout, /何も変えていない.*\n当たる店 2件: テスト食堂、見本亭/u);
    });
  });

  describe("再開するとき", () => {
    it("増やす鍵で、止めた単位を送ること", async () => {
      await run(["resume", "shop", "テスト食堂", "--env", "development"]);
      await run(["resume", "site", "group.example", "--env", "development"]);
      await run(["resume", "all", "--env", "development"]);
      assert.deepEqual(
        requests.map(({ authorization, body }) => [authorization, body.operation, body.input.target.scope]),
        [
          ["Bearer grow-key", "resume", "shop"],
          ["Bearer grow-key", "resume", "domain"],
          ["Bearer grow-key", "resume", "service"],
        ],
      );
    });

    it("増やす鍵が無ければ、止める鍵では送らないこと", async () => {
      const result = await run(["resume", "all", "--env", "development"], { NU_TORI_EATING_OUT_STOP_KEY: "stop-key" });
      assert.deepEqual([result.status, requests.length], [1, 0]);
      assert.match(result.stderr, /NU_TORI_EATING_OUT_GROW_KEY が無い/u);
    });
  });

  describe("返事が、いつもと違うとき", () => {
    it("当たる店が無ければ、綴りを確かめるよう出すこと", async () => {
      reply.body = { changed: true, affectedShops: [] };
      const result = await run(["stop", "テスト食道", "--env", "development"]);
      assert.match(result.stdout, /登録の無い名前。綴りを確かめて/u);
    });

    it("もう済んでいれば、変わりなしと出すこと", async () => {
      reply.body = { changed: false, affectedShops: ["テスト食堂"] };
      const result = await run(["stop", "テスト食堂", "--env", "development"]);
      assert.match(result.stdout, /変わりなし/u);
    });

    it("当たる店が分からなくても、止めたことを出すこと", async () => {
      reply.body = { changed: true, affectedShops: null };
      const result = await run(["stop", "テスト食堂", "--env", "development"]);
      assert.match(result.stdout, /止めた\n当たる店: 値のデータベースを読めず/u);
    });

    it("断られたら、理由を出して落ちること", async () => {
      reply = { status: 401, body: { error: "鍵が合わない" } };
      const result = await run(["stop-all", "--env", "development"]);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /401.*鍵が合わない/u);
    });
  });

  describe("引数が足りないとき", () => {
    it("環境が無い、店が無い、知らない単位の再開を、送らずに落とすこと", async () => {
      const results = [
        await run(["stop", "テスト食堂"]),
        await run(["stop", "--env", "development"]),
        await run(["resume", "everything", "--env", "development"]),
        await run(["resume", "toString", "--env", "development"]),
        await run(["stop", "テスト食堂", "--env", "staging"]),
      ];
      assert.deepEqual(
        results.map(({ status }) => status),
        [1, 1, 1, 1, 1],
      );
      assert.equal(requests.length, 0);
    });
  });
});
