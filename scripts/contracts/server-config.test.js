"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { describe, it, before } = require("node:test");
const {
  checkWrangler,
  checkPackage,
  checkOperationIds,
  checkTableDesignInMigrations,
  checkDurableObjectsWrapped,
  parseJsoncKeepingSlashesInStrings,
} = require("./server-config.js");

const server = join(__dirname, "../../server");
const realConfig = () => parseJsoncKeepingSlashesInStrings(readFileSync(join(server, "wrangler.jsonc"), "utf8"));
const realVitestConfig = readFileSync(join(server, "vitest.config.ts"), "utf8");

describe("サーバーの設定の確かめ", () => {
  describe("wrangler.jsonc", () => {
    describe("本番に無いつなぎを上の階層にだけ足したとき", () => {
      let problems;
      before(() => {
        const config = realConfig();
        config.r2_buckets.push({ binding: "EVIDENCE", bucket_name: "x" });
        problems = checkWrangler(config, realVitestConfig);
      });

      it("環境に受け継がれないので両方に書くよう言うこと", () => {
        assert.match(problems.join("\n"), /r2_buckets .*env\.production.*両方に書く/);
      });
    });

    describe("本番に legacy_error_serialization を足したとき", () => {
      let problems;
      before(() => {
        const config = realConfig();
        config.env.production.compatibility_flags = ["nodejs_compat", "legacy_error_serialization"];
        problems = checkWrangler(config, realVitestConfig);
      });

      it("外すよう言うこと", () => {
        assert.match(problems.join("\n"), /env\.production の compatibility_flags から legacy_error_serialization を外す/);
      });
    });

    describe("compatibility_date が enhanced_error_serialization の既定の日より前のとき", () => {
      let problems;
      before(() => {
        const config = realConfig();
        config.compatibility_date = "2026-01-01";
        problems = checkWrangler(config, realVitestConfig);
      });

      it("日を上げるよう言うこと", () => {
        assert.match(problems.join("\n"), /compatibility_date を 2026-04-21 以降にする/);
      });
    });

    describe("テストの値が無い秘密の値を足したとき", () => {
      let problems;
      before(() => {
        const config = realConfig();
        config.secrets.required.push("NEW_SECRET");
        config.env.production.secrets.required.push("NEW_SECRET");
        problems = checkWrangler(config, realVitestConfig);
      });

      it("テストの値を足すよう言うこと", () => {
        assert.match(problems.join("\n"), /NEW_SECRET.*テストの値が無い/);
      });
    });

    describe("本番だけの秘密の値を vitest.config.ts に書いたとき", () => {
      let problems;
      before(() => {
        problems = checkWrangler(realConfig(), `${realVitestConfig}\nconst x = { POSTHOG_PERSONAL_API_KEY: "a" };`);
      });

      it("書かないよう言うこと", () => {
        assert.match(problems.join("\n"), /env\.production だけの秘密の値 POSTHOG_PERSONAL_API_KEY を書かない/);
      });
    });
  });

  describe("package.json に drizzle-kit があるとき", () => {
    let problems;
    before(() => {
      problems = checkPackage({ devDependencies: { "drizzle-kit": "0.31.0" } });
    });

    it("外すよう言うこと", () => {
      assert.match(problems.join(""), /drizzle-kit を外す/);
    });
  });

  describe("openapi.json に operationId の無い経路があるとき", () => {
    let problems;
    before(() => {
      const document = JSON.parse(readFileSync(join(server, "openapi.json"), "utf8"));
      const [path] = Object.keys(document.paths);
      delete Object.values(document.paths[path])[0].operationId;
      problems = checkOperationIds(document);
    });

    it("operationId を付けるよう言うこと", () => {
      assert.match(problems.join(""), /operationId が無い/);
    });
  });

  describe("Durable Object のクラスを instrumentDurableObjectWithSentry で包んでいないとき", () => {
    let problems;
    before(() => {
      problems = checkDurableObjectsWrapped(realConfig(), ["export class AccountDurableObject extends DurableObject {}"]);
    });

    it("包むよう言うこと", () => {
      assert.match(problems.join(""), /AccountDurableObject を export const AccountDurableObject = instrumentDurableObjectWithSentry/);
    });
  });

  describe("移行に CHECK 制約・アカウントを指す列・created_at があり、コメントにも同じ語があるとき", () => {
    let problems;
    before(() => {
      problems = checkTableDesignInMigrations(
        [
          { path: "do/1.sql", sql: "CREATE TABLE a (id TEXT, kind TEXT CHECK (kind IN ('x')));" },
          { path: "do/2.sql", sql: "CREATE TABLE b (id TEXT, account_id TEXT, created_at INTEGER);" },
          { path: "do/3.sql", sql: "-- CHECK ( は使わない。account_id も created_at も無い\nCREATE TABLE c (id TEXT);" },
        ],
        [{ path: "d1/1.sql", sql: 'CREATE TABLE "user" ("id" TEXT, "createdAt" DATE);' }],
      );
    });

    it("コードの中のものだけを言うこと", () => {
      assert.equal(problems.length, 3);
      assert.match(problems[0], /^do\/1\.sql: CHECK 制約を使わない/);
      assert.match(problems[1], /^do\/2\.sql: 記録の表にアカウントを指す列を置かない/);
      assert.match(problems[2], /^do\/2\.sql: created_at を一律に付けず/);
    });
  });

  describe("移行で値が無いことを '' や -1 や 'N/A' の既定値で表したとき", () => {
    let problems;
    before(() => {
      problems = checkTableDesignInMigrations(
        [
          { path: "do/1.sql", sql: "CREATE TABLE a (id TEXT, note TEXT NOT NULL DEFAULT '', grams INTEGER DEFAULT -1);" },
          { path: "do/2.sql", sql: "CREATE TABLE b (id TEXT, unit TEXT DEFAULT 'n/a', count INTEGER NOT NULL DEFAULT 0, delta INTEGER DEFAULT -10);" },
        ],
        [],
      );
    });

    it("センチネル値の既定値だけを言うこと", () => {
      assert.equal(problems.length, 2);
      assert.match(problems[0], /^do\/1\.sql: DEFAULT '' のように/);
      assert.match(problems[1], /^do\/2\.sql: DEFAULT 'n\/a' のように/);
    });
  });

  describe("wrangler.jsonc の読み方", () => {
    describe("文字列の中に // があり、コメントと末尾のカンマがあるとき", () => {
      let parsed;
      before(() => {
        parsed = parseJsoncKeepingSlashesInStrings('{ "a": "http://x", // c\n "b": [1,], /* d */ }');
      });

      it("文字列を残し、コメントと末尾のカンマを除いて読むこと", () => {
        assert.deepEqual(parsed, { a: "http://x", b: [1] });
      });
    });

    describe("/* が閉じていないとき", () => {
      let parse;
      before(() => {
        parse = () => parseJsoncKeepingSlashesInStrings('{ "a": 1 /* c }');
      });

      it("SyntaxError を投げること", () => {
        assert.throws(parse, SyntaxError);
      });
    });
  });
});
