"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { describe, it } = require("node:test");
const { checkWrangler, checkPackage, checkOperationIds, checkMigrations, checkDurableObjectsWrapped, parseJsonc } = require("./server-config");

const server = join(__dirname, "../server");
const realConfig = () => parseJsonc(readFileSync(join(server, "wrangler.jsonc"), "utf8"));
const realVitestConfig = readFileSync(join(server, "vitest.config.ts"), "utf8");

describe("サーバーの設定の確かめ", () => {
  it("今のリポジトリで通ること", () => {
    const result = spawnSync(process.execPath, [join(__dirname, "server-config")], { encoding: "utf8" });
    assert.equal(result.stderr, "");
    assert.equal(result.status, 0);
  });

  it("本番に無いつなぎを、環境に受け継がれないと言って落とすこと", () => {
    const config = realConfig();
    config.r2_buckets.push({ binding: "EVIDENCE", bucket_name: "x" });
    const [problem] = checkWrangler(config, realVitestConfig);
    assert.match(problem, /r2_buckets .*env\.production.*両方に書く/);
  });

  it("legacy_error_serialization を落とすこと", () => {
    const config = realConfig();
    config.env.production.compatibility_flags = ["nodejs_compat", "legacy_error_serialization"];
    assert.match(checkWrangler(config, realVitestConfig).join("\n"), /env\.production の compatibility_flags から legacy_error_serialization を外す/);
  });

  it("enhanced_error_serialization が既定で効かない compatibility_date を落とすこと", () => {
    const config = realConfig();
    config.compatibility_date = "2026-01-01";
    assert.match(checkWrangler(config, realVitestConfig).join("\n"), /compatibility_date を 2026-04-21 以降にする/);
  });

  it("テストの値が無い秘密の値を落とすこと", () => {
    const config = realConfig();
    config.secrets.required.push("NEW_SECRET");
    config.env.production.secrets.required.push("NEW_SECRET");
    assert.match(checkWrangler(config, realVitestConfig).join("\n"), /NEW_SECRET.*テストの値が無い/);
  });

  it("本番だけの秘密の値を vitest.config.ts に書いたら落とすこと", () => {
    const problems = checkWrangler(realConfig(), `${realVitestConfig}\nconst x = { POSTHOG_PERSONAL_API_KEY: "a" };`);
    assert.match(problems.join("\n"), /env\.production だけの秘密の値 POSTHOG_PERSONAL_API_KEY を書かない/);
  });

  it("drizzle-kit を落とすこと", () => {
    assert.match(checkPackage({ devDependencies: { "drizzle-kit": "0.31.0" } }).join(""), /drizzle-kit を外す/);
  });

  it("operationId の無い経路を落とすこと", () => {
    const document = JSON.parse(readFileSync(join(server, "openapi.json"), "utf8"));
    const [path] = Object.keys(document.paths);
    delete Object.values(document.paths[path])[0].operationId;
    assert.match(checkOperationIds(document).join(""), /operationId が無い/);
  });

  it("instrumentDurableObjectWithSentry で包んでいない Durable Object のクラスを落とすこと", () => {
    const problems = checkDurableObjectsWrapped(realConfig(), ["export class AccountDurableObject extends DurableObject {}"]);
    assert.match(problems.join(""), /AccountDurableObject を export const AccountDurableObject = instrumentDurableObjectWithSentry/);
  });

  it("移行の CHECK 制約・アカウントを指す列・created_at を落とし、コメントの中の語は落とさないこと", () => {
    const problems = checkMigrations(
      [
        { path: "do/1.sql", sql: "CREATE TABLE a (id TEXT, kind TEXT CHECK (kind IN ('x')));" },
        { path: "do/2.sql", sql: "CREATE TABLE b (id TEXT, account_id TEXT, created_at INTEGER);" },
        { path: "do/3.sql", sql: "-- CHECK ( は使わない。account_id も created_at も無い\nCREATE TABLE c (id TEXT);" },
      ],
      [{ path: "d1/1.sql", sql: 'CREATE TABLE "user" ("id" TEXT, "createdAt" DATE);' }],
    );
    assert.equal(problems.length, 3);
    assert.match(problems[0], /^do\/1\.sql: CHECK 制約を使わない/);
    assert.match(problems[1], /^do\/2\.sql: 記録の表にアカウントを指す列を置かない/);
    assert.match(problems[2], /^do\/2\.sql: created_at を一律に付けず/);
  });

  it("文字列の中の // を残して読むこと", () => {
    assert.deepEqual(parseJsonc('{ "a": "http://x", // c\n "b": [1,], }'), { a: "http://x", b: [1] });
  });
});
