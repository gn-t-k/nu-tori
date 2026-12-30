import {
  type Browser,
  type BrowserContext,
  type BrowserWorker,
  errors,
  launch,
  type Page,
} from "@cloudflare/playwright";
import { R } from "@praha/byethrow";
import { z } from "zod";
import type { SourceFailure } from "../../src/domain/registration";
import { hasKcalValue } from "../has-kcal-value";
import type { PageRenderer } from "../page-renderer";
import { composeBlockedUrlPattern } from "./compose-blocked-url-pattern";
import { measuringDomains } from "./measuring-domains";

export const launchPageRenderer = async (
  binding: BrowserWorker,
  stoppedDomains: readonly string[],
): Promise<PageRenderer> => {
  const browser = await launch(binding);
  return {
    render: (page) => renderPage(browser, page, [...measuringDomains, ...stoppedDomains]),
    close: () => browser.close(),
  };
};

const renderPage = async (
  browser: Browser,
  { url, html }: Parameters<PageRenderer["render"]>[0],
  blockedDomains: readonly string[],
): R.ResultAsync<string, SourceFailure> => {
  const context = await browser.newContext({
    userAgent: "Mozilla/5.0 (compatible; nu-tori; +https://nu-tori.app/for-restaurants)",
    locale: "ja-JP",
    viewport: { width: 1280, height: 1600 },
    serviceWorkers: "block",
    acceptDownloads: false,
  });
  try {
    await serveOnlyOneDocument(context, html);
    const page = await context.newPage();
    await blockDomains(page, blockedDomains);
    const rendered = await Promise.race([
      readRenderedHtml(page, url),
      scheduler.wait(maximumMilliseconds).then(() => undefined),
    ]);
    if (rendered === undefined) return failWith("timeout");
    return rendered.length > maximumCharacters ? failWith("too_large") : R.succeed(rendered);
  } catch (error) {
    throwIfDisconnected(browser);
    console.error("ページの表示に失敗した", error instanceof Error ? error.name : typeof error);
    return R.fail({ reason: "unreadable" });
  } finally {
    await context.close();
  }
};

const failWith = (type: "timeout" | "too_large"): R.Result<never, SourceFailure> =>
  R.fail({ reason: "source_error", cause: { type } });

const serveOnlyOneDocument = async (context: BrowserContext, html: string): Promise<void> => {
  let isServed = false;
  await context.route("**/*", (route, request) => {
    if (!request.isNavigationRequest()) {
      return unreadResourceTypes.has(request.resourceType()) ? route.abort() : route.continue();
    }
    if (isServed) return route.abort("aborted");
    isServed = true;
    return route.fulfill({ headers: documentHeaders, body: html });
  });
};

const unreadResourceTypes = new Set(["image", "font", "media"]);

// WebSocket と SharedWorker の通信は、route と Network.setBlockedURLs のどちらでも止められない
const documentHeaders = {
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": "connect-src https: data: blob:; worker-src 'none'",
};

// route は転送の先を見ないので、ドメインはブラウザの側で止める
const blockDomains = async (page: Page, domains: readonly string[]): Promise<void> => {
  const session = await page.context().newCDPSession(page);
  await session.send("Network.enable");
  await session.send("Network.setBlockedURLs", {
    urlPatterns: domains.map((domain) => ({
      urlPattern: composeBlockedUrlPattern(domain),
      block: true,
    })),
  });
};

// Playwright の例外の文には店の URL が入り、cause に付けても Workers のログに残る
const throwIfDisconnected = (browser: Browser): void => {
  if (!browser.isConnected()) throw new Error("ページを開いている途中でブラウザが落ちた");
};

const readRenderedHtml = async (page: Page, url: string): Promise<string | undefined> => {
  await page
    .goto(url, { waitUntil: "domcontentloaded", timeout: maximumLoadingMilliseconds })
    .catch(ignoreTimeout);
  const isStillLoading = await page.evaluate('document.readyState === "loading"');
  if (isStillLoading) return undefined;
  await waitForKcalValue(page);
  return evaluateText(page, "document.documentElement.outerHTML");
};

const waitForKcalValue = async (page: Page): Promise<void> => {
  const deadline = Date.now() + maximumWaitingMilliseconds;
  let before: string | undefined;
  while (Date.now() < deadline) {
    const text = await evaluateText(page, "document.body.innerText");
    if (text === before && hasKcalValue(text)) return;
    before = text;
    await scheduler.wait(pollingMilliseconds);
  }
};

// 終わりなく伸びるページの全部を受け取ると、ブラウザとの通信が詰まり、ブラウザを閉じられなくなる
const evaluateText = async (page: Page, expression: string): Promise<string> =>
  z.string().parse(await page.evaluate(`${expression}.slice(0, ${maximumCharacters + 1})`));

const ignoreTimeout = (error: unknown): void => {
  if (!(error instanceof errors.TimeoutError)) throw error;
};

const maximumMilliseconds = 30_000;
const maximumLoadingMilliseconds = 20_000;
const maximumWaitingMilliseconds = 6000;
const pollingMilliseconds = 500;
const maximumCharacters = 5_000_000;
