import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser } from "playwright";
import { appStoreScreenshots, type AppStoreScreenshot } from "../src/app-store-screenshots.ts";
import { encodeWebp } from "./encode-webp.ts";
import { exists } from "./exists.ts";
import { framedScreenHtml } from "./framed-screen-html.ts";
import { loadBezel, type Bezel } from "./load-bezel.ts";
import { pngDataUrl } from "./png-data-url.ts";
import { withIsolatedPage } from "./with-isolated-page.ts";

// 名前は撮る UI テストとの約束（仕様 #853 の「撮る画面」）
const landingStepScreens = ["step-weigh", "step-photo", "step-guide"] as const;

export const composeScreenshots = async ({
  rawDirectory,
  bezelPath,
  publicDirectory,
  stepShotsPath,
  listingDirectory,
}: {
  rawDirectory: string;
  bezelPath: string;
  publicDirectory: string;
  stepShotsPath: string;
  listingDirectory: string | undefined;
}): Promise<void> => {
  const requiredScreens = new Set<string>(landingStepScreens);
  if (listingDirectory !== undefined) {
    for (const { screen } of appStoreScreenshots) requiredScreens.add(screen);
  }
  const missing: string[] = [];
  for (const name of requiredScreens) {
    if (!(await exists(path.join(rawDirectory, `${name}.png`)))) {
      missing.push(name);
    }
  }
  if (missing.length > 0) {
    throw new Error(
      `生の画面が足りない: ${missing.join(", ")}（${rawDirectory} に <名前>.png で置く）`,
    );
  }

  const landingStepWidth = 200;
  const browser = await chromium.launch();
  try {
    const canvasPage = await browser.newPage();
    try {
      const bezel = await loadBezel(canvasPage, bezelPath);
      const height = Math.round((landingStepWidth * bezel.height) / bezel.width);
      const stepsDirectory = path.join(publicDirectory, "landing-a", "steps");
      await mkdir(stepsDirectory, { recursive: true });
      const shots: Partial<LandingStepShots> = {};
      for (const name of landingStepScreens) {
        const png = await renderFramedScreen({
          browser,
          bezel,
          screenPath: path.join(rawDirectory, `${name}.png`),
          width: landingStepWidth,
          height,
        });
        const webp = await encodeWebp(canvasPage, png);
        await writeFile(path.join(stepsDirectory, `${name}.webp`), webp);
        shots[name] = { src: `/landing-a/steps/${name}.webp`, width: landingStepWidth, height };
      }
      await mkdir(path.dirname(stepShotsPath), { recursive: true });
      await writeFile(stepShotsPath, `${JSON.stringify(shots, undefined, 2)}\n`);

      if (listingDirectory !== undefined) {
        await mkdir(listingDirectory, { recursive: true });
        for (const screenshot of appStoreScreenshots) {
          const png = await renderListingScreenshot({ browser, bezel, rawDirectory, screenshot });
          await writeFile(path.join(listingDirectory, `${screenshot.name}.png`), png);
        }
      }
    } finally {
      await canvasPage.close();
    }
  } finally {
    await browser.close();
  }
};

const renderFramedScreen = async ({
  browser,
  bezel,
  screenPath,
  width,
  height,
}: {
  browser: Browser;
  bezel: Bezel;
  screenPath: string;
  width: number;
  height: number;
}): Promise<Buffer> => {
  const landingStepScale = 2;
  return withIsolatedPage(
    { browser, width, height, deviceScaleFactor: landingStepScale },
    async (page) => {
      const screenDataUrl = pngDataUrl(await readFile(screenPath));
      await page.setContent(
        [
          "<!doctype html>",
          `<style>${await readFile(siteCssPath, "utf8")}</style>`,
          "<style>html, body { margin: 0; background: transparent; }</style>",
          framedScreenHtml(bezel, screenDataUrl),
        ].join(""),
      );
      return await page.screenshot({ type: "png", omitBackground: true });
    },
  );
};

// 地を塗るので、PNG はアルファのチャンネルを持たない（App Store が透過を受け付けないため）
const renderListingScreenshot = async ({
  browser,
  bezel,
  rawDirectory,
  screenshot,
}: {
  browser: Browser;
  bezel: Bezel;
  rawDirectory: string;
  screenshot: AppStoreScreenshot;
}): Promise<Buffer> => {
  // App Store の iPhone の 6.9 インチの大きさ
  const width = 1320;
  const height = 2868;
  // 端末はキャンバスの高さの約75%で、下に寄せる。枠は切らずに全体を見せる（Apple の決まり）
  const deviceHeight = 2180;
  const deviceBottom = 110;
  const deviceWidth = (deviceHeight * bezel.width) / bezel.height;
  // 見出しの字の大きさは DESIGN.md の typography に無い。App Store の検索の結果で縮んでも読める大きさにする（#867）
  const headlineFontSize = 112;
  const headlineLineHeight = 1.3;
  return withIsolatedPage({ browser, width, height, deviceScaleFactor: 1 }, async (page) => {
    const screenDataUrl = pngDataUrl(
      await readFile(path.join(rawDirectory, `${screenshot.screen}.png`)),
    );
    const headlineStyle = [
      "position: absolute",
      "left: 90px",
      "right: 90px",
      "top: 170px",
      "margin: 0",
      `font-size: ${headlineFontSize}px`,
      "font-weight: 800",
      `line-height: ${headlineLineHeight}`,
      "letter-spacing: 0.01em",
      "text-align: center",
      "word-break: auto-phrase",
      "text-wrap: balance",
      "color: #ffffff",
    ].join("; ");
    const deviceStyle = [
      "position: absolute",
      `left: ${(width - deviceWidth) / 2}px`,
      `bottom: ${deviceBottom}px`,
      `width: ${deviceWidth}px`,
    ].join("; ");
    await page.setContent(
      [
        "<!doctype html>",
        `<style>${await readFile(siteCssPath, "utf8")}</style>`,
        `<style>html, body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; position: relative; background: var(--primary); }</style>`,
        `<h1 lang="ja" style="${headlineStyle}">${headlineHtml(screenshot)}</h1>`,
        `<div style="${deviceStyle}">${framedScreenHtml(bezel, screenDataUrl)}</div>`,
      ].join(""),
    );
    // 見出しは2行まで（#867 の解決コメントの1）
    const fits = await page.evaluate(
      ({ sizes, lineHeight }) => {
        const headline = document.querySelector("h1");
        if (headline === null) return false;
        for (const size of sizes) {
          headline.style.fontSize = `${size}px`;
          if (headline.getBoundingClientRect().height <= size * lineHeight * 2 + 1) return true;
        }
        return false;
      },
      { sizes: [headlineFontSize, 108, 104, 100, 96], lineHeight: headlineLineHeight },
    );
    if (!fits) {
      throw new Error(`見出しが2行に収まらない: ${screenshot.name}（${screenshot.headline.text}）`);
    }
    return await page.screenshot({ type: "png" });
  });
};

const headlineHtml = ({ headline, emphasis }: AppStoreScreenshot) => {
  const at = headline.text.indexOf(emphasis);
  if (emphasis === "" || at === -1) {
    throw new Error(`見出しに要の語が無い: 「${emphasis}」（${headline.text}）`);
  }
  return [
    escapeHtml(headline.text.slice(0, at)),
    // 要の語の色は DESIGN.md の colors に無い。#867 の試作の案A で決めた値
    `<span style="color: #ffe27a; white-space: nowrap">${escapeHtml(emphasis)}</span>`,
    escapeHtml(headline.text.slice(at + emphasis.length)),
  ].join("");
};

const escapeHtml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const siteCssPath = path.join(import.meta.dirname, "..", "public", "site.css");

type LandingStepShots = Record<
  (typeof landingStepScreens)[number],
  { src: string; width: number; height: number }
>;
