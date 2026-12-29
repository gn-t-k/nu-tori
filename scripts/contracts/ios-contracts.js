"use strict";

const { readdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const BUNDLE_ID = "app.nu-tori";
const PROJECT = "ios/NuTori.xcodeproj/project.pbxproj";
const WRANGLER = "server/wrangler.jsonc";
const LISTING_SCENE = "ios/NuToriUITests/ListingScene.swift";
const RAW_SCREENS = "site/src/app-store-screenshots.ts";
const UI_TESTS = "ios/NuToriUITests";
const MAP = ".agents/skills/verify-ios/features";

const check = (root) => {
  const read = (path) => readFileSync(join(root, path), "utf8");
  const project = read(PROJECT);
  return [
    ...bundleIdProblems(project, read(WRANGLER)),
    ...projectFileListProblems(project),
    ...screenNameProblems(read(LISTING_SCENE), read(RAW_SCREENS)),
    ...missingUiTestsInVerifyIosMap(
      Object.fromEntries(listFiles(root, MAP, ".md").map((path) => [path, read(path)])),
      listFiles(root, UI_TESTS, ".swift").map(read).join("\n"),
    ),
  ];
};

const bundleIdProblems = (project, wrangler) => {
  const appIds = [...project.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = "?([^";]+)"?;/g)]
    .map((match) => match[1])
    .filter((id) => !/\.((ui-)?tests|widget)$/.test(id));
  const audiences = [...wrangler.matchAll(/"APPLE_BUNDLE_ID"\s*:\s*"([^"]*)"/g)].map((match) => match[1]);
  const wrong = [
    ...appIds.filter((id) => id !== BUNDLE_ID).map((id) => `${PROJECT} の PRODUCT_BUNDLE_IDENTIFIER が ${id}`),
    ...audiences.filter((id) => id !== BUNDLE_ID).map((id) => `${WRANGLER} の APPLE_BUNDLE_ID が ${id}`),
  ];
  if (appIds.length === 0) wrong.push(`${PROJECT} にアプリの PRODUCT_BUNDLE_IDENTIFIER が無い`);
  if (audiences.length === 0) wrong.push(`${WRANGLER} に APPLE_BUNDLE_ID が無い`);
  return wrong.map(
    (problem) =>
      `${problem}。Bundle ID は ${BUNDLE_ID} から変えない。App Store Connect に上げたあとは変えられず、サーバーの Sign in with Apple の aud（APPLE_BUNDLE_ID）もこの値を見る`,
  );
};

const projectFileListProblems = (project) => {
  const files = [...project.matchAll(/\/\* ([^*]+\.swift) in Sources \*\//g)].map((match) => match[1]);
  return [...new Set(files)].map(
    (file) =>
      `${PROJECT} に ${file} が並んでいる。ファイルはフォルダの同期（PBXFileSystemSynchronizedRootGroup）が拾うので、project.pbxproj に足さず、フォルダに置くだけにする`,
  );
};

const screenNameProblems = (listingScene, rawScreens) => {
  const body = /enum ListingScene\b[^{]*\{([\s\S]*?)\n\s*(?:@MainActor\s+)?func\b/.exec(listingScene)?.[1] ?? "";
  const scenes = [...body.matchAll(/^\s*case\s+\w+\s*=\s*"([^"]+)"/gm)].map((match) => match[1]);
  const union = /type RawScreenName\s*=([^;]*);/.exec(rawScreens)?.[1] ?? "";
  const screens = [...union.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  if (scenes.length === 0) return [`${LISTING_SCENE} の ListingScene に rawValue つきの case が見つからない`];
  if (screens.length === 0) return [`${RAW_SCREENS} の RawScreenName に名前が見つからない`];
  const onlyScenes = scenes.filter((name) => !screens.includes(name));
  const onlyScreens = screens.filter((name) => !scenes.includes(name));
  const explain =
    "ListingScene の rawValue は、撮った生の画面のファイル名（<名前>.png）として site の RawScreenName が読む約束。両方に足すか、両方から消す";
  return [
    ...onlyScenes.map((name) => `${name} は ${LISTING_SCENE} にあり ${RAW_SCREENS} の RawScreenName に無い。${explain}`),
    ...onlyScreens.map((name) => `${name} は ${RAW_SCREENS} の RawScreenName にあり ${LISTING_SCENE} に無い。${explain}`),
  ];
};

const listFiles = (root, dir, extension) =>
  readdirSync(join(root, dir), { recursive: true })
    .filter((name) => name.endsWith(extension))
    .sort()
    .map((name) => `${dir}/${name}`);

const missingUiTestsInVerifyIosMap = (maps, uiTestSource) => {
  const problems = [];
  for (const [path, text] of Object.entries(maps)) {
    const classes = [...text.matchAll(/ui-test\.sh((?:\s+[A-Z]\w*)+)/g)].flatMap((match) => match[1].trim().split(/\s+/));
    const methods = [...text.matchAll(/`(test_[^`]+)`/g)].map((match) => match[1]);
    for (const name of new Set(classes)) {
      if (!new RegExp(`\\bclass\\s+${name}\\b`).test(uiTestSource)) problems.push(`${path}: UI テストのクラス ${name} が ${UI_TESTS} に無い`);
    }
    for (const name of new Set(methods)) {
      if (!uiTestSource.includes(`func ${name}(`)) problems.push(`${path}: UI テストのメソッド ${name} が ${UI_TESTS} に無い`);
    }
  }
  return problems.map((problem) => `${problem}。UI テストを足した・名前を変えた・消したら、地図の行も直す`);
};

module.exports = {
  name: "Bundle ID・project.pbxproj・見本の場面の名前・verify-ios の地図の約束",
  check,
  bundleIdProblems,
  projectFileListProblems,
  screenNameProblems,
  missingUiTestsInVerifyIosMap,
};
