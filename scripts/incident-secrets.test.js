"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join } = require("node:path");
const { describe, it, before, after } = require("node:test");

const DOC = "| `CLOUDFLARE_API_TOKEN` | GitHub |\n| `NU_TORI_ASC_*` | 環境 |\n| `BETTER_AUTH_SECRET` | Worker |\n";

const run = (files) => {
  const root = mkdtempSync(join(tmpdir(), "incident-secrets-"));
  for (const [path, text] of Object.entries({ "docs/agents/production-incidents.md": DOC, ...files })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  const result = spawnSync(process.execPath, [join(__dirname, "incident-secrets"), root], { encoding: "utf8" });
  return { root, result };
};

const cases = [
  [
    "Worker の秘密の値が表に無いとき",
    { "server/wrangler.jsonc": '{ "secrets": { "required": ["BETTER_AUTH_SECRET", "NEW_KEY"] } }' },
    /^server\/wrangler\.jsonc: 秘密の値 NEW_KEY が/m,
  ],
  [
    "ワークフローの秘密の値が表に無いとき",
    { ".github/workflows/a.yml": "env:\n  A: ${{ secrets.NEW_TOKEN }}\n" },
    /^\.github\/workflows\/a\.yml: 秘密の値 NEW_TOKEN が/m,
  ],
  [
    "名前の頭だけが同じ別の値のとき",
    { "server/wrangler.jsonc": '{ "secrets": { "required": ["BETTER_AUTH_SECRET_2"] } }' },
    /BETTER_AUTH_SECRET_2/,
  ],
];

describe("秘密の値が、本番で起きたときの手順の鍵の表に載っているかを見る", () => {
  for (const [title, files, message] of cases) {
    describe(title, () => {
      let root;
      let result;
      before(() => {
        ({ root, result } = run(files));
      });
      after(() => rmSync(root, { recursive: true, force: true }));

      it("落ちること", () => {
        assert.equal(result.status, 1);
      });

      it("どこで宣言した何が無いかと、足す先を出すこと", () => {
        assert.match(result.stderr, message);
        assert.match(result.stderr, /production-incidents\.md/);
      });
    });
  }

  describe("どれも表に載っているとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({
        "server/wrangler.jsonc": '{ "secrets": { "required": ["BETTER_AUTH_SECRET"] }, "env": { "production": { "secrets": { "required": ["BETTER_AUTH_SECRET"] } } } }',
        ".github/workflows/a.yml": "env:\n  A: ${{ secrets.CLOUDFLARE_API_TOKEN }}\n  B: ${{ secrets.NU_TORI_ASC_KEY_ID }}\n  C: ${{ secrets.GITHUB_TOKEN }}\n",
      }));
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    it("通ること", () => {
      assert.equal(result.status, 0, result.stderr);
    });
  });
});
