#!/usr/bin/env node
// 体重の入力カードを、偽のホスト（MCP Apps の約束で話す親のページ）の枠に入れて、実際に押して確かめる。サーバーは要らない。
// 使い方: weight-card.js <画像を置くフォルダ>（playwright を読み込める環境で。どこからでも読めなければ NODE_PATH で渡す）
"use strict";

const assert = require("node:assert/strict");
const { mkdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");

const card = readFileSync(join(__dirname, "../../../../server/src/plugin/weight-card/bundled-weight-card.html"), "utf8");
const outputDirectory = process.argv[2];
if (outputDirectory === undefined) {
  console.error("使い方: weight-card.js <画像を置くフォルダ>");
  process.exit(2);
}
mkdirSync(outputDirectory, { recursive: true });

const previousWeight = { weightKilograms: 60.5, measuredAt: "2026-12-29T07:10" };
const allCapabilities = { serverTools: {}, message: { text: {} }, updateModelContext: { text: {} } };

// ブラウザの中で動く。外の変数は使えない
const startHost = ({ html, theme, capabilities, toolResult, sendsResultFirst }) => {
  document.body.style.cssText = `margin:0;padding:16px;font-family:sans-serif;background:${theme === "dark" ? "#1f1e1d" : "#ffffff"}`;
  document.documentElement.style.colorScheme = theme;
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts");
  frame.style.cssText = `display:block;width:100%;height:0;box-sizing:border-box;border:1px solid ${theme === "dark" ? "#4a4946" : "#dddddd"};border-radius:12px`;
  window.received = [];
  window.answerToolCall = () => ({ structuredContent: { status: "recorded", weightId: "weight-1", latestWeight: null }, content: [] });
  const post = (message) => frame.contentWindow.postMessage({ jsonrpc: "2.0", ...message }, "*");
  window.notifyCard = (method, params) => post({ method, params });
  const sendToolResult = () => window.notifyCard("ui/notifications/tool-result", toolResult);
  window.addEventListener("message", async ({ source, data }) => {
    if (source !== frame.contentWindow) return;
    window.received.push(data);
    if (data.method === "ui/initialize") {
      if (sendsResultFirst) sendToolResult();
      post({ id: data.id, result: { protocolVersion: "2026-01-26", hostInfo: { name: "fake", version: "1" }, hostCapabilities: capabilities, hostContext: { theme } } });
    } else if (data.method === "ui/notifications/initialized") {
      if (!sendsResultFirst) sendToolResult();
    } else if (data.method === "ui/notifications/size-changed") {
      frame.style.height = `${data.params.height + 2}px`;
    } else if (data.method === "tools/call") {
      const answer = await window.answerToolCall(data.params);
      post(answer === "error" ? { id: data.id, error: { code: -32000, message: "failed" } } : { id: data.id, result: answer });
    } else if (data.id !== undefined && data.method !== undefined) {
      post({ id: data.id, result: {} });
    }
  });
  frame.srcdoc = html;
  document.body.append(frame);
};

const openCard = async (browser, options = {}) => {
  const { theme = "light", width = 390, capabilities = allCapabilities, previous = previousWeight, sendsResultFirst = false } = options;
  const page = await browser.newPage({ viewport: { width, height: 420 }, deviceScaleFactor: 2 });
  const problems = [];
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("request", (request) => {
    if (/^https?:/.test(request.url())) problems.push(`外への要求: ${request.url()}`);
  });
  await page.goto("about:blank");
  await page.evaluate(startHost, {
    html: card,
    theme,
    capabilities,
    sendsResultFirst,
    toolResult: { content: [], structuredContent: { requestId: "card-1", previousWeight: previous } },
  });
  const frame = page.frameLocator("iframe");
  await frame.getByText(previous === null ? "まだ記録がありません" : "前回 60.5 kg（12月29日）").waitFor();
  return {
    page,
    problems,
    input: frame.getByLabel("体重"),
    increase: frame.getByRole("button", { name: "0.1 kg 増やす" }),
    decrease: frame.getByRole("button", { name: "0.1 kg 減らす" }),
    record: frame.locator("#record"),
    remind: frame.getByRole("button", { name: "毎朝聞いてもらう" }),
    text: (text) => frame.getByText(text),
    sent: async (method) => (await page.evaluate(() => window.received)).filter((message) => message.method === method).map(({ params }) => params),
    calls: async () => (await page.evaluate(() => window.received)).filter(({ method }) => method === "tools/call").map(({ params }) => params.arguments),
    screenshot: (name) => page.locator("body").screenshot({ path: join(outputDirectory, `${name}.png`) }),
  };
};

const redrawCard = (page) => page.evaluate(() => {
  const frame = document.querySelector("iframe");
  frame.srcdoc = `${frame.srcdoc} `;
});

const scenarios = {
  "前回の値から始め、動かして記録し、直して記録しなおし、毎朝を頼む": async (browser) => {
    const opened = await openCard(browser);
    const { page, input, increase, decrease, record, remind, text, sent, calls, screenshot } = opened;
    const [initialize] = await sent("ui/initialize");
    assert.equal(initialize.protocolVersion, "2026-01-26");
    assert.equal(await input.inputValue(), "60.5");
    assert.equal(await remind.isVisible(), false);
    await screenshot("weight-card-light");
    await increase.click();
    await increase.click();
    await decrease.click();
    assert.equal(await input.inputValue(), "60.6");
    await record.dblclick();
    await text("60.6 kg を記録しました").waitFor();
    assert.equal(await record.isDisabled(), true);
    const [{ requestId: firstRequestId }] = await calls();
    assert.match(firstRequestId, /^card-1-\d+-\d+-0$/);
    assert.deepEqual(await sent("tools/call"), [{ name: "record_weight", arguments: { requestId: firstRequestId, weightKilograms: 60.6 } }]);
    assert.deepEqual((await sent("ui/update-model-context")).map(({ content }) => content[0].text), ["使う人が、体重の入力カードで 60.6 kg を記録した。（weightId: weight-1）"]);
    await text("記録済み 60.6 kg").waitFor();
    await screenshot("weight-card-recorded-light");
    await increase.click();
    await text("記録は 60.6 kg のままです。「記録を直す」を押すと 60.7 kg に直ります。").waitFor();
    await screenshot("weight-card-edited-after-record-light");
    await decrease.click();
    await text("60.6 kg を記録しました").waitFor();
    assert.equal(await record.isDisabled(), true);
    await input.fill("６０。４");
    await input.press("Enter");
    await text("60.4 kg に直しました").waitFor();
    await screenshot("weight-card-corrected-light");
    assert.equal(await input.inputValue(), "60.4");
    await input.fill("60.6");
    await record.click();
    await text("60.6 kg に直しました").waitFor();
    const drawing = firstRequestId.slice(0, -1);
    assert.deepEqual(await calls(), [
      { requestId: `${drawing}0`, weightKilograms: 60.6 },
      { requestId: `${drawing}1`, weightKilograms: 60.4, correctsWeightId: "weight-1" },
      { requestId: `${drawing}2`, weightKilograms: 60.6, correctsWeightId: "weight-1" },
    ]);
    await remind.click();
    await text("続きは、チャットで確かめてください。").waitFor();
    await text("60.6 kg に直しました").waitFor();
    await screenshot("weight-card-reminded-light");
    assert.deepEqual(await sent("ui/message"), [{ role: "user", content: [{ type: "text", text: "毎朝、体重を聞いて nu-tori に記録する定期タスクを作って" }] }]);
    const height = await page.frames()[1].evaluate(() => Math.ceil(document.body.getBoundingClientRect().height));
    await page.waitForFunction((expected) => window.received.findLast(({ method }) => method === "ui/notifications/size-changed").params.height === expected, height, { timeout: 5000 });
    return opened;
  },
  "記録中は押せず、失敗したら同じ requestId でやり直せる": async (browser) => {
    const opened = await openCard(browser, { theme: "dark" });
    const { page, record, input, text, calls, screenshot } = opened;
    await screenshot("weight-card-dark");
    await page.evaluate(() => {
      window.answerToolCall = () => new Promise((resolve) => { window.finishToolCall = resolve; });
    });
    await record.click();
    assert.equal(await record.isDisabled(), true);
    assert.equal(await input.isDisabled(), true);
    await screenshot("weight-card-recording-dark");
    await page.evaluate(() => window.finishToolCall({ isError: true, content: [] }));
    await text("記録できませんでした").waitFor();
    await screenshot("weight-card-failed-dark");
    await page.evaluate(() => { window.answerToolCall = () => "error"; });
    await record.click();
    await page.waitForFunction(() => window.received.filter(({ method }) => method === "tools/call").length === 2);
    await text("記録できませんでした").waitFor();
    await page.evaluate(() => {
      window.answerToolCall = () => ({ structuredContent: { status: "already_recorded", weightId: "weight-1" }, content: [] });
    });
    await record.click();
    await text("60.5 kg は、もう記録してあります").waitFor();
    await screenshot("weight-card-recorded-dark");
    const requestIds = (await calls()).map(({ requestId }) => requestId);
    assert.equal(requestIds.length, 3);
    assert.equal(new Set(requestIds).size, 1);
    return opened;
  },
  "直しの答えが届かなければ、前の値が今の記録だと言わず、前の値にも戻せる": async (browser) => {
    const opened = await openCard(browser);
    const { page, record, increase, decrease, text, calls, screenshot } = opened;
    await record.click();
    await text("60.5 kg を記録しました").waitFor();
    await increase.click();
    await page.evaluate(() => { window.answerToolCall = () => ({ isError: true, content: [] }); });
    await record.click();
    await text("記録できませんでした").waitFor();
    await text("記録済み 60.5 kg").waitFor();
    await page.evaluate(() => { window.answerToolCall = () => new Promise(() => {}); });
    await record.click();
    await text("記録できたか確かめられませんでした").waitFor({ timeout: 35_000 });
    await decrease.click();
    await text("さきほどの記録が届いたか、確かめられていません。「記録を直す」を押すと 60.5 kg で記録します。").waitFor();
    await text("今の記録を確かめられません").waitFor();
    await screenshot("weight-card-unseen-record-light");
    await page.evaluate(() => {
      window.answerToolCall = () => ({ structuredContent: { status: "corrected", weightId: "weight-1" }, content: [] });
    });
    await record.click();
    await text("60.5 kg に直しました").waitFor();
    await text("記録済み 60.5 kg").waitFor();
    assert.deepEqual((await calls()).map(({ weightKilograms }) => weightKilograms), [60.5, 60.6, 60.6, 60.5]);
    return opened;
  },
  "同じ結果で描き直しても、前に使った requestId を送らない": async (browser) => {
    const opened = await openCard(browser);
    const { page, record, text, calls } = opened;
    await record.click();
    await text("60.5 kg を記録しました").waitFor();
    await redrawCard(page);
    await text("60.5 kg を記録しました").waitFor({ state: "detached" });
    await record.click();
    await text("60.5 kg を記録しました").waitFor();
    const requestIds = (await calls()).map(({ requestId }) => requestId);
    assert.equal(requestIds.length, 2);
    assert.equal(new Set(requestIds).size, 2);
    return opened;
  },
  "前回が無い人は空から始め、範囲の外を記録させない": async (browser) => {
    const opened = await openCard(browser, { previous: null, width: 320, sendsResultFirst: true });
    const { page, input, record, increase, text, sent, screenshot } = opened;
    assert.equal(await input.inputValue(), "");
    assert.equal(await record.isDisabled(), true);
    assert.equal(await increase.isDisabled(), true);
    await text("20〜300 kg の数字を入れてください。").waitFor();
    await screenshot("weight-card-first-320");
    await input.fill("605");
    await input.press("Enter");
    assert.equal(await record.isDisabled(), true);
    assert.deepEqual(await sent("tools/call"), []);
    const overflow = await page.frames()[1].evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `横にはみ出す: ${overflow}px`);
    return opened;
  },
  "ui/message に対応しないホストでは、毎朝のボタンを出さない": async (browser) => {
    const opened = await openCard(browser, { capabilities: { serverTools: {} } });
    await opened.record.click();
    await opened.text("60.5 kg を記録しました").waitFor();
    assert.equal(await opened.remind.isVisible(), false);
    assert.deepEqual(await opened.sent("ui/update-model-context"), []);
    return opened;
  },
  "ホストが枠の中の body の余白を消しても、カードの端に余白が残る": async (browser) => {
    const opened = await openCard(browser, { width: 720 });
    const card = opened.page.frames()[1];
    await card.addStyleTag({ content: "body { margin: 0 !important; padding: 0 !important; }" });
    const gaps = await card.evaluate(() => {
      const heading = document.querySelector(".heading").getBoundingClientRect();
      const record = document.querySelector("#record").getBoundingClientRect();
      return { top: heading.top, bottom: document.body.getBoundingClientRect().height - record.bottom };
    });
    assert.deepEqual(gaps, { top: 16, bottom: 16 });
    await opened.screenshot("weight-card-body-reset-720");
    return opened;
  },
  "あとから明暗が変わったら追いかけ、広い幅でも崩れない": async (browser) => {
    const opened = await openCard(browser, { width: 720 });
    await opened.screenshot("weight-card-light-720");
    const readColor = () => opened.page.frames()[1].evaluate(() => getComputedStyle(document.body).color);
    assert.equal(await readColor(), "rgb(0, 0, 0)");
    await opened.page.evaluate(() => window.notifyCard("ui/notifications/host-context-changed", { theme: "dark" }));
    await opened.page.frames()[1].waitForFunction(() => getComputedStyle(document.body).color === "rgb(255, 255, 255)");
    return opened;
  },
};

const main = async () => {
  const browser = await chromium.launch();
  try {
    for (const [name, run] of Object.entries(scenarios)) {
      const { page, problems } = await run(browser);
      assert.deepEqual(problems, []);
      await page.close();
      console.log(`ok ${name}`);
    }
  } finally {
    await browser.close();
  }
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
