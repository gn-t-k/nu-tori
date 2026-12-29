"use strict";

const { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync } = require("node:fs");
const { join } = require("node:path");

const WRITING_TOOLS = ["Write", "Edit", "MultiEdit", "NotebookEdit", "Agent", "Task"];

const check = (root) => [...skillLinks(root), ...subagentDefinitions(root), ...mcpServers(root)];

const skillLinks = (root) => {
  const problems = [];
  const shared = listNames(join(root, ".agents/skills"));
  const claude = listNames(join(root, ".claude/skills"));
  for (const name of shared) {
    const link = join(root, ".claude/skills", name);
    const expected = `../../.agents/skills/${name}`;
    if (!claude.includes(name) || !lstatSync(link).isSymbolicLink() || readlinkSync(link) !== expected) {
      problems.push(
        `.claude/skills/${name}: ${expected} へのリンクにする（ln -s ${expected} .claude/skills/${name}）。Claude Code は .claude/skills/ を、Codex は .agents/skills/ を読むので、skill の中身は .agents/skills/ に1つだけ置く`,
      );
    }
  }
  for (const name of claude) {
    if (shared.includes(name)) continue;
    problems.push(
      `.claude/skills/${name}: 中身を .agents/skills/${name}/ に移し、.claude/skills/${name} はそこへのリンクにする。.claude/skills/ にだけ置くと Codex から見えない`,
    );
  }
  return problems;
};

const subagentDefinitions = (root) => {
  const problems = [];
  const claude = listNames(join(root, ".claude/agents")).filter((name) => name.endsWith(".md")).map((name) => name.slice(0, -3));
  const codex = listNames(join(root, ".codex/agents")).filter((name) => name.endsWith(".toml")).map((name) => name.slice(0, -5));
  for (const name of claude) {
    const definition = `.claude/agents/${name}.md`;
    const frontmatter = /^---\n([\s\S]*?)\n---\n/u.exec(readFileSync(join(root, definition), "utf8"))?.[1] ?? "";
    if (!/^model: \S+/mu.test(frontmatter)) {
      problems.push(`${definition}: 先頭の --- の中に model: を書く。決まって立てるサブエージェントのモデルは定義で決める（docs/agents/agent-orchestration.md「モデル」）`);
    }
    if (name.endsWith("-review")) {
      const tools = /^tools: (.*)$/mu.exec(frontmatter)?.[1];
      const writing = tools === undefined ? ["（tools: が無く、すべての道具）"] : WRITING_TOOLS.filter((tool) => tools.split(/,\s*/u).includes(tool));
      if (writing.length > 0) {
        problems.push(
          `${definition}: tools: から ${writing.join("・")} を外す。レビュー役は直さないので書く道具を持たせず、入れ子のサブエージェントに頼むと結果を待たずに返したことがある（#544）ので Agent も持たせない`,
        );
      }
    }
    const pointer = `.codex/agents/${name}.toml`;
    if (!codex.includes(name)) {
      problems.push(`${pointer}: 無い。name と description と、${definition} の本文を読むよう指す developer_instructions だけを置く`);
      continue;
    }
    const toml = readFileSync(join(root, pointer), "utf8");
    if (!toml.includes(`name = "${name}"`) || !toml.includes(definition)) {
      problems.push(`${pointer}: name = "${name}" にし、developer_instructions で ${definition} の本文を読むよう指す。中身の正本は ${definition} に置く`);
    }
  }
  for (const name of codex) {
    if (!claude.includes(name)) {
      problems.push(`.codex/agents/${name}.toml: 指す先の .claude/agents/${name}.md が無い。定義の正本を .claude/agents/ に置くか、この1行を消す`);
    }
  }
  return problems;
};

const mcpServers = (root) => {
  const configs = {
    ".mcp.json": jsonServers(root, ".mcp.json"),
    ".codex/config.toml": tomlServers(root, ".codex/config.toml"),
    ".cursor/mcp.json": jsonServers(root, ".cursor/mcp.json"),
  };
  const problems = [];
  const names = new Set(Object.values(configs).flatMap((servers) => Object.keys(servers)));
  for (const name of [...names].sort()) {
    for (const [path, servers] of Object.entries(configs)) {
      if (!(name in servers)) {
        problems.push(`${path}: MCP のサーバー ${name} が無い。Claude Code・Codex・Cursor の3つの設定に同じサーバーを置く`);
      } else if (!/scripts\/[\w-]+/u.test(servers[name])) {
        problems.push(
          `${path}: MCP のサーバー ${name} を、scripts/ の起動スクリプトを呼ぶ形にする。版や環境変数は起動スクリプトの1か所に書き、3つの設定に写さない`,
        );
      }
    }
  }
  return problems;
};

const jsonServers = (root, path) => {
  if (!existsSync(join(root, path))) return {};
  const servers = JSON.parse(readFileSync(join(root, path), "utf8")).mcpServers ?? {};
  return Object.fromEntries(Object.entries(servers).map(([name, server]) => [name, JSON.stringify(server)]));
};

const tomlServers = (root, path) => {
  if (!existsSync(join(root, path))) return {};
  const servers = {};
  let current;
  for (const line of readFileSync(join(root, path), "utf8").split("\n")) {
    const table = /^\[mcp_servers\.([\w-]+)\]\s*$/u.exec(line);
    if (table) {
      current = table[1];
      servers[current] = "";
    } else if (/^\[/u.test(line)) {
      current = undefined;
    } else if (current !== undefined) {
      servers[current] += `${line}\n`;
    }
  }
  return servers;
};

const listNames = (directory) => (existsSync(directory) ? readdirSync(directory).filter((name) => !name.startsWith(".")).sort() : []);

module.exports = {
  name: "skill のリンク、サブエージェントの定義、MCP の設定が、Claude Code・Codex・Cursor でそろっているか",
  check,
};
