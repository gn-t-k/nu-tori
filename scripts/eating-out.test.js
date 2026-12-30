"use strict";

const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const { createServer } = require("node:http");
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { describe, it, before, after, beforeEach, afterEach } = require("node:test");

const KEYS = {
  NU_TORI_EATING_OUT_STOP_KEY_DEVELOPMENT: "stop-key",
  NU_TORI_EATING_OUT_GROW_KEY_DEVELOPMENT: "grow-key",
  NU_TORI_EATING_OUT_STOP_KEY_PRODUCTION: "production-stop-key",
  NU_TORI_EATING_OUT_GROW_KEY_PRODUCTION: "production-grow-key",
};

describe("外食サーバーを開発者が操作するコマンド", () => {
  let server;
  let requests;
  let reply;
  let directory;
  before(async () => {
    server = createServer(async (request, response) => {
      let body = "";
      for await (const chunk of request) body += chunk;
      requests.push({ path: request.url, authorization: request.headers.authorization, body: JSON.parse(body) });
      if (reply.isCutBeforeHeaders) return request.socket.destroy();
      if (reply.isCutInBody) return response.writeHead(200, { "Content-Length": 100 }).write("{", () => request.socket.destroy());
      response.writeHead(reply.status).end(JSON.stringify(reply.body));
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  });
  after(() => server.close());
  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "eating-out-test-"));
    requests = [];
    reply = { status: 200, body: { changed: true, affectedShops: ["テスト食堂"] } };
  });

  afterEach(() => rmSync(directory, { recursive: true }));

  const run = (args, keys = KEYS) =>
    new Promise((resolve) => {
      const child = spawn(process.execPath, [join(__dirname, "eating-out"), ...args], {
        env: { PATH: process.env.PATH, TMPDIR: directory, NU_TORI_EATING_OUT_DEVELOPER_ORIGIN: `http://127.0.0.1:${server.address().port}`, ...keys },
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

    it("本番には、本番の鍵で送ること", async () => {
      await run(["stop-all", "--env", "production"]);
      const missing = await run(["stop-all", "--env", "production"], { NU_TORI_EATING_OUT_STOP_KEY_DEVELOPMENT: "stop-key" });
      assert.deepEqual(
        requests.map(({ authorization }) => authorization),
        ["Bearer production-stop-key"],
      );
      assert.equal(missing.status, 1);
    });

    it("増やす鍵しか無ければ、増やす鍵で送ること", async () => {
      await run(["stop-all", "--env", "development"], { NU_TORI_EATING_OUT_GROW_KEY_DEVELOPMENT: "grow-key" });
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

  describe("表を取り消すとき", () => {
    const menu = { registeredAt: "2040-10-01T15:00:00.000Z", checkedAt: "2040-10-08T15:00:00.000Z", itemCount: 12 };
    const args = ["retract", "テスト食堂", "--env", "development"];
    beforeEach(() => {
      reply.body = { result: "retracted", shop: "テスト食堂", retracted: menu, next: null };
    });

    it("止める鍵で送り、取り消した表と、代わりの表が無いことを出すこと", async () => {
      const result = await run(args);
      assert.deepEqual([requests[0].authorization, requests[0].body], ["Bearer stop-key", { operation: "retract", input: { shop: "テスト食堂" } }]);
      assert.equal(
        result.stdout,
        [
          "development テスト食堂: 表を取り消した",
          "取り消す表: 2040-10-02 に登録、2040-10-09 に最後に確かめた、12品",
          "代わりに返る表は無い。登録し直すまで、値を返さない",
          "",
        ].join("\n"),
      );
      assert.equal(result.status, 0, result.stderr);
    });

    it("--dry-run では、見るだけの操作を送り、代わりに返る表を出すこと", async () => {
      reply.body.next = { ...menu, itemCount: 9 };
      const result = await run([...args, "--dry-run"]);
      assert.deepEqual(requests[0].body, { operation: "previewRetraction", input: { shop: "テスト食堂" } });
      assert.match(result.stdout, /何も変えていない.*\n取り消す表: .*12品\n代わりに返る表.*9品/u);
    });

    it("取り消せる表が無ければ、理由を出して落ちること", async () => {
      reply.body = { result: "unknown_shop" };
      const unknown = await run(args);
      reply.body = { result: "no_menu", shop: "テスト食堂" };
      const empty = await run(args);
      assert.deepEqual([unknown.status, empty.status], [1, 1]);
      assert.match(unknown.stdout, /綴りを確かめて/u);
      assert.match(empty.stdout, /取り消す表が無い/u);
    });

    for (const [when, cutReply] of [
      ["サーバーが落ちた", { status: 500, body: {} }],
      ["返事の前に切れた", { isCutBeforeHeaders: true }],
      ["返事の途中で切れた", { isCutInBody: true }],
    ]) {
      it(`${when}ら、同じコマンドの前に --dry-run を勧めること`, async () => {
        reply = cutReply;
        const result = await run(args);
        assert.deepEqual([requests.length, result.status], [1, 1]);
        assert.match(result.stderr, /先に --dry-run/u);
        assert.doesNotMatch(result.stderr, /残りだけが進む|\n {4}at /u);
      });
    }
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
      const result = await run(["resume", "all", "--env", "development"], { NU_TORI_EATING_OUT_STOP_KEY_DEVELOPMENT: "stop-key" });
      assert.deepEqual([result.status, requests.length], [1, 0]);
      assert.match(result.stderr, /NU_TORI_EATING_OUT_GROW_KEY_DEVELOPMENT が無い/u);
    });
  });

  describe("表を文字にするとき", () => {
    const args = ["read-source", "見本/食堂", "--domain", "sample.example", "--domain", "files.example", "--url", "https://sample.example/menu", "--env", "development"];
    const skeleton = {
      shop: "見本/食堂",
      domains: ["sample.example", "files.example"],
      calledNames: [],
      url: "https://sample.example/menu",
      contentHash: "0123456789abcdef",
      rows: [],
    };
    const base = () => join(directory, "nu-tori-eating-out", "見本_食堂-0123456789ab");
    beforeEach(() => {
      reply.body = { result: "read", text: "見本丼 700", contentHash: "0123456789abcdef" };
    });

    it("増やす鍵で送り、文字と、register にそのまま渡せる形の JSON をファイルに出すこと", async () => {
      const result = await run(args);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(requests[0].authorization, "Bearer grow-key");
      assert.deepEqual(requests[0].body, {
        operation: "readSource",
        input: { shop: skeleton.shop, domains: skeleton.domains, url: skeleton.url },
      });
      assert.equal(readFileSync(`${base()}.txt`, "utf8"), "見本丼 700");
      assert.deepEqual(JSON.parse(readFileSync(`${base()}.json`, "utf8")), skeleton);
      assert.ok(result.stdout.includes(`${base()}.txt`) && result.stdout.includes(`${base()}.json`));
    });

    it("同じ中身の表をやり直したら、書き足した行と呼び名を引き継ぎ、ほかは新しく書いた値にすること", async () => {
      await run(args);
      const written = { calledNames: ["みほん"], rows: [{ name: "見本丼", kcal: 700 }] };
      writeFileSync(`${base()}.json`, JSON.stringify({ ...skeleton, ...written }));
      const result = await run(["read-source", "見本/食堂", "--domain", "moved.example", "--url", "https://moved.example/menu", "--env", "development"]);
      assert.deepEqual(JSON.parse(readFileSync(`${base()}.json`, "utf8")), {
        ...skeleton,
        ...written,
        domains: ["moved.example"],
        url: "https://moved.example/menu",
      });
      assert.match(result.stdout, /引き継いだ/u);
    });

    it("前の JSON を読めなければ、上書きせずに落ちること", async () => {
      await run(args);
      writeFileSync(`${base()}.json`, "書きかけ");
      const result = await run(args);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /JSON として読めない/u);
      assert.equal(readFileSync(`${base()}.json`, "utf8"), "書きかけ");
    });

    it("取れなかったら、理由を出して落ちること", async () => {
      reply.body = { result: "refused", failure: { reason: "robots_disallowed", host: "sample.example" } };
      const result = await run(args);
      assert.equal(result.status, 1);
      assert.match(result.stdout, /sample\.example の robots\.txt が断っている/u);
    });

    it("ドメインか URL が無いとき、ほかのコマンドの指定が付いているときは、送らずに落とすこと", async () => {
      const results = [
        await run(["read-source", "見本食堂", "--url", "https://sample.example/", "--env", "development"]),
        await run(["read-source", "見本食堂", "--domain", "sample.example", "--env", "development"]),
        await run([...args, "--dry-run"]),
        await run(["stop", "見本食堂", "--domain", "sample.example", "--env", "development"]),
      ];
      assert.deepEqual([results.map(({ status }) => status), requests.length], [[1, 1, 1, 1], 0]);
    });
  });

  describe("店ごとの状態を見るとき", () => {
    const status = {
      shop: "見本食堂",
      domains: ["sample.example", "files.example"],
      url: "https://sample.example/menu?a=1&b=2",
      checkedAt: "2040-10-01T15:00:00.000Z",
      isStale: false,
      isStopped: false,
      isRetracted: false,
      needsReading: false,
      failureReason: null,
    };
    const aiSpending = {
      research: {
        first: { dollars: 0.12345, dollarsPerMonth: 3.1 },
        again: { dollars: 0, dollarsPerMonth: 6.2 },
      },
      searches: { today: 4, perDay: 10 },
      identification: { dollars: 0.0104, callsToday: 2, callsPerDay: 100 },
    };

    it("最後に、今月の AI の費用と、今日調べ始めた店の数を、上限と一緒に出すこと", async () => {
      reply.body = { shops: [], aiSpending };
      const result = await run(["status", "--env", "development"]);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(
        result.stdout,
        [
          "development 表を登録した店 0件（期限切れ 0件、取り消した 0件、読み直しが要る 0件）",
          "今月の AI の費用",
          "  新しい店を調べる: 0.123ドル（上限 3.1ドル）",
          "  値のある店を調べ直す: 0.000ドル（上限 6.2ドル）",
          "  店を見分ける: 0.010ドル（上限は回数で決まる。今日 2回、上限 1日100回）",
          "今日調べ始めた店: 4店（上限 1日10店）",
          "",
        ].join("\n"),
      );
    });

    it("費用を返さない版のサーバーなら、費用の行だけを省くこと", async () => {
      reply.body = { shops: [status] };
      const result = await run(["status", "--env", "development"]);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(
        result.stdout,
        ["development 表を登録した店 1件（期限切れ 0件、取り消した 0件、読み直しが要る 0件）", "見本食堂: 最後に確かめた日 2040-10-02", ""].join("\n"),
      );
    });

    it("止める鍵で送り、確かめた日、止めていること、期限切れ、確かめ直せていない理由を店ごとに出すこと", async () => {
      reply.body = {
        shops: [status, { ...status, shop: "見本亭", isStale: true, isStopped: true, failureReason: "source_error" }, { ...status, shop: "見本屋", failureReason: "あとから増えた理由" }],
        aiSpending,
      };
      const result = await run(["status", "--env", "development"]);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual([requests[0].authorization, requests[0].body], ["Bearer stop-key", { operation: "status", input: {} }]);
      assert.equal(
        result.stdout.split("今月の AI の費用")[0],
        [
          "development 表を登録した店 3件（期限切れ 1件、取り消した 0件、読み直しが要る 0件）",
          "見本食堂: 最後に確かめた日 2040-10-02",
          "見本亭: 最後に確かめた日 2040-10-02、止めている、期限切れ、確かめ直せていない理由: サイトから取れなかった",
          "見本屋: 最後に確かめた日 2040-10-02、確かめ直せていない理由: あとから増えた理由",
          "",
        ].join("\n"),
      );
    });

    it("取り消した店には、取り消したことと、返す表が残っていないことを出すこと", async () => {
      reply.body = {
        shops: [
          { ...status, isRetracted: true, checkedAt: null, needsReading: true },
          { ...status, shop: "見本亭", isRetracted: true, isStale: true, needsReading: true },
        ],
        aiSpending,
      };
      const result = await run(["status", "--env", "development"]);
      assert.match(result.stdout, /取り消した 2件/u);
      assert.match(result.stdout, /^見本食堂: 返す表が無い、取り消した、読み直しが要る$/mu);
      assert.match(result.stdout, /^見本亭: 最後に確かめた日 2040-10-02、取り消した、期限切れ、読み直しが要る$/mu);
    });

    it("読み直しが要る店には、そのまま打てる read-source を付けること", async () => {
      reply.body = { shops: [{ ...status, shop: "見本's 食堂", isStale: true, needsReading: true, failureReason: "content_changed" }], aiSpending };
      const result = await run(["status", "--env", "development"]);
      const command = result.stdout.split("\n").find((line) => line.startsWith("  scripts/eating-out read-source ")) ?? "";
      const parsed = spawnSync("sh", ["-c", `printf '%s\\n' ${command}`], { encoding: "utf8" }).stdout.trimEnd().split("\n");
      assert.deepEqual(parsed.slice(1), ["read-source", "見本's 食堂", "--domain", "sample.example", "--domain", "files.example", "--url", status.url, "--env", "development"]);
    });
  });

  describe("登録するとき", () => {
    let args;
    beforeEach(() => {
      const path = join(directory, "registration.json");
      writeFileSync(path, JSON.stringify({ shop: "見本食堂", rows: [] }));
      args = ["register", path, "--env", "development"];
    });

    it("ファイルの中身を増やす鍵で送り、入れた件数と、落とした行と理由を出すこと", async () => {
      reply.body = {
        result: "registered",
        menu: "added",
        savedSizeCount: 21,
        tableDate: "2040-10-01",
        unreadRows: { count: 12, examples: ["見本カレー 800"] },
        rejectedRows: [
          { name: "見本丼", size: "大盛", reason: "numbers_not_on_line" },
          { name: "見本うどん", size: null, reason: "あとから増えた理由" },
        ],
      };
      const result = await run(args);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(requests[0], {
        path: "/operations",
        authorization: "Bearer grow-key",
        body: { operation: "register", input: { shop: "見本食堂", rows: [], isReplacement: false } },
      });
      assert.match(result.stdout, /表を登録した\n入れた値 21件.*\n表の日付: 2040-10-01\n書き出していない行 12件.*\n {2}見本カレー 800\n落とした行 2件:\n {2}見本丼 大盛: 元の表の1行に.*\n {2}見本うどん: あとから増えた理由/u);
    });

    it("日付が無いことと、書き漏らしを数えられなかったことを出すこと", async () => {
      reply.body = { result: "registered", menu: "added", savedSizeCount: 1, rejectedRows: [], unreadRows: null, tableDate: null };
      const result = await run(args);
      assert.match(result.stdout, /表の日付: 書かれていない\n書き出していない行: .*数えられない/u);
      assert.doesNotMatch(result.stdout, /100g/u);
    });

    it("100g あたりの文があれば、あると出すこと", async () => {
      reply.body = { result: "registered", menu: "added", savedSizeCount: 1, rejectedRows: [], unreadRows: null, tableDate: null, hasNotePer100: true };
      const result = await run(args);
      assert.match(result.stdout, /100g あたりの文がある/u);
    });

    it("前の表との違いが大きければ、両方の表と --replace を出して落ち、付ければ確かめたと伝えること", async () => {
      reply.body = {
        result: "refused",
        failure: {
          reason: "unconfirmed_replacement",
          current: { itemCount: 10, url: "https://sample.example/menu" },
          next: { itemCount: 7, url: "https://sample.example/new" },
        },
      };
      const result = await run(args);
      assert.equal(result.status, 1);
      assert.match(result.stdout, /何も保存していない。前の表 10品（https:\/\/sample\.example\/menu） → 7品（https:\/\/sample\.example\/new）.*--replace/u);
      await run([...args, "--replace"]);
      assert.equal(requests[1].body.input.isReplacement, true);
    });

    it("ほかのコマンドに --replace を付けたら、送らずに落とすこと", async () => {
      const result = await run(["status", "--replace", "--env", "development"]);
      assert.deepEqual([result.status, requests.length], [1, 0]);
    });

    it("書き出していない行が多くて入らなかったら、数と行の例を出して落ちること", async () => {
      reply.body = {
        result: "table_rejected",
        rejection: { reason: "too_many_unread_rows", unreadCount: 2, rowCount: 10 },
        rejectedRows: [],
        unreadRows: { count: 2, examples: ["見本丼 650", "見本そば 410"] },
        tableDate: null,
      };
      const result = await run(args);
      assert.equal(result.status, 1);
      assert.match(result.stdout, /10行のうち2行.*\n.*\n書き出していない行 2件.*\n {2}見本丼 650\n {2}見本そば 410/u);
    });

    it("kcal の一部だけを書いた行が多くて入らなかったら、その数を出して落ちること", async () => {
      reply.body = {
        result: "table_rejected",
        rejection: { reason: "too_many_partly_read_rows", partlyReadCount: 3, rowCount: 10 },
        rejectedRows: [{ name: "見本丼", size: null, reason: "size_omitted" }],
        unreadRows: { count: 3, examples: ["見本丼 650 640"] },
        tableDate: null,
      };
      const result = await run(args);
      assert.equal(result.status, 1);
      assert.match(result.stdout, /一部の値だけ.*10行のうち3行/u);
    });

    it("表ごと入らなかったら、理由と落とした行を出して落ちること", async () => {
      reply.body = {
        result: "table_rejected",
        rejection: { reason: "too_many_rejected_rows", rejectedCount: 1, rowCount: 2 },
        rejectedRows: [{ name: "見本丼", size: null, reason: "name_not_on_line" }],
        unreadRows: { count: 0, examples: [] },
        tableDate: null,
      };
      const result = await run(args);
      assert.equal(result.status, 1);
      assert.match(result.stdout, /2行のうち1行.*\n.*\n落とした行 1件/u);
    });

    it("表が変わっていたら、read-source からやり直すよう出して落ちること", async () => {
      reply.body = { result: "refused", failure: { reason: "content_changed" } };
      const result = await run(args);
      assert.equal(result.status, 1);
      assert.match(result.stdout, /何も保存していない.*read-source/u);
    });

    it("取り消した表と同じなら、行を読み直すよう出して落ちること", async () => {
      reply.body = { result: "refused", failure: { reason: "retracted" } };
      const result = await run(args);
      assert.equal(result.status, 1);
      assert.match(result.stdout, /何も保存していない。取り消した表.*erase、resume shop、register の順/u);
    });

    it("JSON として読めないファイルを、送らずに落とすこと", async () => {
      writeFileSync(args[1], "{");
      const result = await run(args);
      assert.deepEqual([result.status, requests.length], [1, 0]);
      assert.match(result.stderr, /JSON として読めない/u);
    });
  });

  describe("呼び名を忘れさせるとき", () => {
    it("増やす鍵で送り、見分け直すことを出すこと", async () => {
      reply.body = { result: "forgotten" };
      const result = await run(["forget-name", "みほん", "--env", "development"]);
      assert.deepEqual([requests[0].authorization, requests[0].body], ["Bearer grow-key", { operation: "forgetName", input: { name: "みほん" } }]);
      assert.equal(result.stdout, "development みほん: 忘れた。次に聞かれたら見分け直す\n");
      assert.equal(result.status, 0, result.stderr);
    });

    it("消せない名前なら、理由を出して落ちること", async () => {
      reply.body = { result: "refused", reason: "registered_name" };
      const refused = await run(["forget-name", "みほん", "--env", "development"]);
      reply.body = { result: "unknown_name" };
      const unknown = await run(["forget-name", "みほん", "--env", "development"]);
      assert.deepEqual([refused.status, unknown.status], [1, 1]);
      assert.match(refused.stdout, /消していない。register で登録した/u);
      assert.match(unknown.stdout, /綴りを確かめて/u);
    });
  });

  describe("返事が、いつもと違うとき", () => {
    it("つながりが切れたら、もう一度打てば残りが進むと出すこと", async () => {
      reply = { isCutBeforeHeaders: true };
      const result = await run(["stop", "テスト食堂", "--env", "development"]);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /つながらない.*\n.*残りだけが進む/u);
    });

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

  describe("ログが公開される GitHub Actions の中のとき", () => {
    it("どのコマンドも送らずに落とし、書かれた店の名前も出さないこと", async () => {
      const path = join(directory, "registration.json");
      writeFileSync(path, JSON.stringify({ shop: "テスト食堂", rows: [] }));
      const commands = [
        ["status"],
        ["stop", "テスト食堂"],
        ["stop", "テスト食堂", "--dry-run"],
        ["stop-site", "group.example", "--dry-run"],
        ["erase", "テスト食堂"],
        ["retract", "テスト食堂"],
        ["resume", "all"],
        ["read-source", "テスト食堂", "--domain", "sample.example", "--url", "https://sample.example/"],
        ["register", path],
        ["forget-name", "テスト食堂"],
      ];
      const results = await Promise.all(commands.map((command) => run([...command, "--env", "development"], { ...KEYS, GITHUB_ACTIONS: "true" })));
      assert.deepEqual([results.map(({ status }) => status), requests.length], [commands.map(() => 1), 0]);
      assert.ok(results.every(({ stdout, stderr }) => !`${stdout}${stderr}`.includes("テスト食堂")));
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
