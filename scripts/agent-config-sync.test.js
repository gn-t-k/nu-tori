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

const failsWith = (title, files, pattern) => {
  describe(title, () => {
    let root;
    let result;
    before(() => {
      ({ root, result } = run({ ...VALID, ...files }));
    });
    after(() => rmSync(root, { recursive: true }));

    it("直し方を言って落ちること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, pattern);
    });
  });
};

describe("エージェントの設定のそろい", () => {
  describe("落とすとき", () => {
    failsWith("skill を .claude/skills/ からリンクしていないとき", { ".claude/skills/tdd": undefined }, /\.claude\/skills\/tdd: \.\.\/\.\.\/\.agents\/skills\/tdd へのリンクにする/u);
    failsWith("skill を .claude/skills/ にだけ置いたとき", { ".claude/skills/new/SKILL.md": "x" }, /\.claude\/skills\/new: 中身を \.agents\/skills\/new\/ に移し/u);
    failsWith("レビュー役に書く道具を持たせたとき", { ".claude/agents/docs-review.md": REVIEW_DEFINITION.replace("Bash", "Bash, Edit, Agent") }, /tools: から Edit・Agent を外す/u);
    failsWith("定義に model が無いとき", { ".claude/agents/docs-review.md": REVIEW_DEFINITION.replace("model: sonnet\n", "") }, /model: を書く/u);
    failsWith("Codex の定義が無いとき", { ".codex/agents/docs-review.toml": undefined }, /\.codex\/agents\/docs-review\.toml: 無い/u);
    failsWith("Codex の定義が本文を指さないとき", { ".codex/agents/docs-review.toml": 'name = "docs-review"\ndeveloper_instructions = "本文"\n' }, /developer_instructions で \.claude\/agents\/docs-review\.md の本文を読むよう指す/u);
    failsWith("MCP のサーバーが1つの設定に無いとき", { ".cursor/mcp.json": JSON.stringify({ mcpServers: {} }) }, /\.cursor\/mcp\.json: MCP のサーバー mobilebuildmcp が無い/u);
    failsWith("MCP のサーバーを起動スクリプトを通さずに書いたとき", { ".codex/config.toml": '[mcp_servers.mobilebuildmcp]\ncommand = "xcrun"\nargs = ["mcpbridge"]\n' }, /\.codex\/config\.toml: MCP のサーバー mobilebuildmcp を、scripts\/ の起動スクリプトを呼ぶ形にする/u);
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
