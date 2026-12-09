"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join } = require("node:path");
const { describe, it, before, after } = require("node:test");

const REVIEW_DEFINITION = "---\nname: docs-review\ndescription: d\ntools: Read, Grep, Glob, Bash\nmodel: sonnet\n---\n\n本文\n";
const REVIEW_POINTER = 'name = "docs-review"\ndescription = "d"\ndeveloper_instructions = """\n.claude/agents/docs-review.md を読む\n"""\n';
const JSON_MCP = JSON.stringify({ mcpServers: { mobilebuildmcp: { command: "sh", args: ["-c", "exec scripts/mobilebuildmcp"] } } });
const TOML_MCP = '[mcp_servers.mobilebuildmcp]\ncommand = "sh"\nargs = ["-c", "exec scripts/mobilebuildmcp"]\n';

const VALID = {
  ".agents/skills/tdd/SKILL.md": "x",
  ".claude/skills/tdd": { link: "../../.agents/skills/tdd" },
  ".claude/skills/model-based-ui-design/SKILL.md": "x",
  ".claude/agents/docs-review.md": REVIEW_DEFINITION,
  ".codex/agents/docs-review.toml": REVIEW_POINTER,
  ".mcp.json": JSON_MCP,
  ".codex/config.toml": TOML_MCP,
  ".cursor/mcp.json": JSON_MCP,
};

const run = (files) => {
  const root = mkdtempSync(join(tmpdir(), "agent-config-sync-"));
  for (const [path, content] of Object.entries(files)) {
    if (content === undefined) continue;
    mkdirSync(dirname(join(root, path)), { recursive: true });
    if (typeof content === "string") writeFileSync(join(root, path), content);
    else symlinkSync(content.link, join(root, path));
  }
  const result = spawnSync(process.execPath, [join(__dirname, "agent-config-sync"), root], { encoding: "utf8" });
  return { root, result };
};

describe("エージェントの設定のそろい", () => {
  describe("落とすとき", () => {
    describe("skill を .claude/skills/ からリンクしていないとき", () => {
      let root;
      let result;
      before(() => {
        ({ root, result } = run({ ...VALID, ".claude/skills/tdd": undefined }));
      });
      after(() => rmSync(root, { recursive: true }));

      it("直し方を言って落ちること", () => {
        assert.equal(result.status, 1);
        assert.match(result.stderr, /\.claude\/skills\/tdd: \.\.\/\.\.\/\.agents\/skills\/tdd へのリンクにする/u);
      });
    });

    describe("skill を .claude/skills/ にだけ置いたとき", () => {
      let root;
      let result;
      before(() => {
        ({ root, result } = run({ ...VALID, ".claude/skills/new/SKILL.md": "x" }));
      });
      after(() => rmSync(root, { recursive: true }));

      it("直し方を言って落ちること", () => {
        assert.equal(result.status, 1);
        assert.match(result.stderr, /\.claude\/skills\/new: 中身を \.agents\/skills\/new\/ に移し/u);
      });
    });

    describe("レビュー役に書く道具を持たせたとき", () => {
      let root;
      let result;
      before(() => {
        ({ root, result } = run({ ...VALID, ".claude/agents/docs-review.md": REVIEW_DEFINITION.replace("Bash", "Bash, Edit, Agent") }));
      });
      after(() => rmSync(root, { recursive: true }));

      it("直し方を言って落ちること", () => {
        assert.equal(result.status, 1);
        assert.match(result.stderr, /tools: から Edit・Agent を外す/u);
      });
    });

    describe("定義に model が無いとき", () => {
      let root;
      let result;
      before(() => {
        ({ root, result } = run({ ...VALID, ".claude/agents/docs-review.md": REVIEW_DEFINITION.replace("model: sonnet\n", "") }));
      });
      after(() => rmSync(root, { recursive: true }));

      it("直し方を言って落ちること", () => {
        assert.equal(result.status, 1);
        assert.match(result.stderr, /model: を書く/u);
      });
    });

    describe("Codex の定義が無いとき", () => {
      let root;
      let result;
      before(() => {
        ({ root, result } = run({ ...VALID, ".codex/agents/docs-review.toml": undefined }));
      });
      after(() => rmSync(root, { recursive: true }));

      it("直し方を言って落ちること", () => {
        assert.equal(result.status, 1);
        assert.match(result.stderr, /\.codex\/agents\/docs-review\.toml: 無い/u);
      });
    });

    describe("Codex の定義が本文を指さないとき", () => {
      let root;
      let result;
      before(() => {
        ({ root, result } = run({ ...VALID, ".codex/agents/docs-review.toml": 'name = "docs-review"\ndeveloper_instructions = "本文"\n' }));
      });
      after(() => rmSync(root, { recursive: true }));

      it("直し方を言って落ちること", () => {
        assert.equal(result.status, 1);
        assert.match(result.stderr, /developer_instructions で \.claude\/agents\/docs-review\.md の本文を読むよう指す/u);
      });
    });

    describe("MCP のサーバーが1つの設定に無いとき", () => {
      let root;
      let result;
      before(() => {
        ({ root, result } = run({ ...VALID, ".cursor/mcp.json": JSON.stringify({ mcpServers: {} }) }));
      });
      after(() => rmSync(root, { recursive: true }));

      it("直し方を言って落ちること", () => {
        assert.equal(result.status, 1);
        assert.match(result.stderr, /\.cursor\/mcp\.json: MCP のサーバー mobilebuildmcp が無い/u);
      });
    });

    describe("MCP のサーバーを起動スクリプトを通さずに書いたとき", () => {
      let root;
      let result;
      before(() => {
        ({ root, result } = run({ ...VALID, ".codex/config.toml": '[mcp_servers.mobilebuildmcp]\ncommand = "xcrun"\nargs = ["mcpbridge"]\n' }));
      });
      after(() => rmSync(root, { recursive: true }));

      it("直し方を言って落ちること", () => {
        assert.equal(result.status, 1);
        assert.match(result.stderr, /\.codex\/config\.toml: MCP のサーバー mobilebuildmcp を、scripts\/ の起動スクリプトを呼ぶ形にする/u);
      });
    });
  });

  describe("決まりどおりのとき", () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run(VALID));
    });
    after(() => rmSync(root, { recursive: true }));

    it("通ること", () => {
      assert.equal(result.stderr, "");
      assert.equal(result.status, 0);
    });
  });
});
