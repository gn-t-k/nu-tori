"use strict";

const { existsSync, readdirSync, readFileSync, statSync } = require("node:fs");
const { join, relative } = require("node:path");

const allowedPublicScripts = ["landing-a.js"];
const jsonScriptTypes = ["application/json", "application/ld+json"];

const check = (root) => {
  const site = join(root, "site");
  return [
    ...findInlineStylesAndScripts(site),
    ...findPublicScripts(site),
    ...findScreenshotImports(site),
    ...findAnnouncementProblems(site),
    ...findSelfInTests(site),
  ];
};

const listFiles = (dir) =>
  existsSync(dir)
    ? readdirSync(dir)
        .sort()
        .flatMap((name) => {
          const path = join(dir, name);
          return statSync(path).isDirectory() ? listFiles(path) : [path];
        })
    : [];

const lineOf = (text, index) => text.slice(0, index).split("\n").length;

const isTest = (path) => /\.test\.tsx?$/.test(path);

const findInlineStylesAndScripts = (site) =>
  listFiles(join(site, "src"))
    .filter((path) => path.endsWith(".tsx") && !isTest(path))
    .flatMap((path) => {
      const text = readFileSync(path, "utf8");
      const name = `site/${relative(site, path)}`;
      const problems = [];
      for (const match of text.matchAll(/(?:\sstyle=|<style[\s>])/g)) {
        problems.push(
          `${name}:${lineOf(text, match.index)}: インラインの style。Content-Security-Policy（src/security-headers.ts）が許さないので、見た目は public/site.css に書く`,
        );
      }
      for (const match of text.matchAll(/<script\b([^>]*)>/g)) {
        const attributes = match[1];
        const literalType = /\stype="([^"]*)"/.exec(attributes);
        const ok = literalType ? jsonScriptTypes.includes(literalType[1]) : /\s(?:src|type)=/.test(attributes);
        if (!ok) {
          problems.push(
            `${name}:${lineOf(text, match.index)}: インラインのスクリプト。Content-Security-Policy（src/security-headers.ts）が許さないので、ページに JavaScript を置かない。スクリプトが読む値は、実行されない <script type="application/json"> に置く`,
          );
        }
      }
      return problems;
    });

const findPublicScripts = (site) =>
  listFiles(join(site, "public"))
    .map((path) => relative(join(site, "public"), path))
    .filter((path) => /\.[cm]?js$/.test(path) && !allowedPublicScripts.includes(path))
    .map(
      (path) =>
        `site/public/${path}: ページに JavaScript を足さない。例外は LP の版 a の見本を動かす public/landing-a.js だけ（#660）で、中身と文は書き出しで作る`,
    );

const findScreenshotImports = (site) => {
  const path = join(site, "src/app-store-screenshots.ts");
  if (!existsSync(path)) return [];
  const text = readFileSync(path, "utf8");
  return [...text.matchAll(/^(?:import|export)\s(?!type\s)[^;]*?\sfrom\s|^import\s+["']|import\(/gm)]
    .filter((match) => !/^export\s+(?:const|type|function|let)\s/.test(match[0]))
    .map(
      (match) =>
        `site/src/app-store-screenshots.ts:${lineOf(text, match.index)}: 合成のコマンドが Node のまま読むので、このファイルはほかのモジュールを import しない（import type はよい）`,
    );
};

const findAnnouncementProblems = (site) => {
  const dir = join(site, "src/announcements");
  return listFiles(dir).flatMap((path) => {
    const fileName = relative(dir, path);
    const name = `site/src/announcements/${fileName}`;
    const match = /^(\d{4}-\d{2}-\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*\.tsx$/.exec(fileName);
    if (!match) {
      return [`${name}: 告知のファイルの名前は <出した日>-<英小文字の名前>.tsx（例: 2026-11-03-sync-outage.tsx）にする`];
    }
    const text = readFileSync(path, "utf8");
    if (!/^export const announcement\b/m.test(text)) {
      return [`${name}: 告知のページは announcement の名前で読むので、export const announcement: Announcement = ... で出す`];
    }
    const publishedOn = /publishedOn:\s*"([^"]*)"/.exec(text);
    if (publishedOn && publishedOn[1] !== match[1]) {
      return [`${name}: ファイルの名前の日（${match[1]}）と publishedOn（${publishedOn[1]}）が違う。どちらも出した日にする`];
    }
    return [];
  });
};

const findSelfInTests = (site) =>
  listFiles(join(site, "src"))
    .filter(isTest)
    .flatMap((path) => {
      const text = readFileSync(path, "utf8");
      return [...text.matchAll(/import\s*\{[^}]*\bSELF\b[^}]*\}\s*from\s*["']cloudflare:test["']/g)].map(
        (match) =>
          `site/${relative(site, path)}:${lineOf(text, match.index)}: SELF は assets の振り分けの前段（run_worker_first）を通らないので使わない。src/testing/fetch-site.ts の fetchSite で要求を投げる`,
      );
    });

module.exports = {
  name: "ページのソースが CSP と書き出しの決まりに沿うか",
  check,
};
