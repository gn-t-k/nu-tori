import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Page } from "playwright";
import {
  appStoreScreenshots,
  listingRawScreens,
  type ListingRawScreenName,
} from "../src/app-store-screenshots.ts";
import { assertRawScreens } from "./assert-raw-screens.ts";
import {
  listingScreenshotHeight,
  listingScreenshotWidth,
  listingStripHtml,
} from "./listing-strip-html.ts";
import { pngDataUrl } from "./png-data-url.ts";
import { withIsolatedPage } from "./with-isolated-page.ts";

export const composeListingScreenshots = async ({
  rawDirectory,
  listingDirectory,
  fontCss,
}: {
  rawDirectory: string;
  listingDirectory: string;
  fontCss: string;
}): Promise<void> => {
  await assertRawScreens(rawDirectory, listingRawScreens);

  const readScreen = async (name: ListingRawScreenName) =>
    pngDataUrl(await readFile(path.join(rawDirectory, `${name}.png`)));
  const html = listingStripHtml({
    screenshots: appStoreScreenshots,
    images: {
      screens: {
        "photo-estimated": await readScreen("photo-estimated"),
        "nutrition-label": await readScreen("nutrition-label"),
        "text-meal": await readScreen("text-meal"),
        dish: await readScreen("dish"),
        "step-weigh": await readScreen("step-weigh"),
        "step-guide": await readScreen("step-guide"),
        "weight-trend": await readScreen("weight-trend"),
        "weekly-review": await readScreen("weekly-review"),
        "meal-correction": await readScreen("meal-correction"),
        "meal-feedback": await readScreen("meal-feedback"),
        "amount-question": await readScreen("amount-question"),
        "usual-dishes": await readScreen("usual-dishes"),
        "personal-note-remembered": await readScreen("personal-note-remembered"),
        "personal-notes": await readScreen("personal-notes"),
      },
      oyakodonPhoto: await readPhoto("oyakodon"),
    },
    siteCss: await readFile(path.join(publicDirectory, "site.css"), "utf8"),
    fontCss,
  });

  await mkdir(listingDirectory, { recursive: true });
  await removeDroppedScreenshots(listingDirectory);
  const browser = await chromium.launch();
  try {
    await withIsolatedPage(
      {
        browser,
        width: listingScreenshotWidth * appStoreScreenshots.length,
        height: listingScreenshotHeight,
        deviceScaleFactor: 1,
      },
      async (page) => {
        await page.setContent(html);
        await page.evaluate(async () => {
          await document.fonts.ready;
        });
        await fitHeadlines(page);
        for (const [index, { name }] of appStoreScreenshots.entries()) {
          // 地を塗るので、PNG はアルファのチャンネルを持たない（App Store が透過を受け付けないため）
          const png = await page.screenshot({
            type: "png",
            clip: {
              x: index * listingScreenshotWidth,
              y: 0,
              width: listingScreenshotWidth,
              height: listingScreenshotHeight,
            },
          });
          await writeFile(path.join(listingDirectory, `${name}.png`), png);
        }
      },
    );
  } finally {
    await browser.close();
  }
};

// 見出しは2行まで（#867 の解決コメントの1）
const fitHeadlines = async (page: Page) => {
  const unfit = await page.evaluate((sizes) => {
    const lineHeight = 1.3;
    return [...document.querySelectorAll("h1")]
      .filter(
        (headline) =>
          !sizes.some((size) => {
            headline.style.fontSize = `${size}px`;
            return headline.getBoundingClientRect().height <= size * lineHeight * 2 + 1;
          }),
      )
      .map((headline) => headline.textContent);
  }, headlineFontSizes);
  if (unfit.length > 0) throw new Error(`見出しが2行に収まらない: ${unfit.join(", ")}`);
};

const headlineFontSizes = [128, 120, 112, 104, 96];

const removeDroppedScreenshots = async (listingDirectory: string) => {
  const kept = new Set(appStoreScreenshots.map(({ name }) => `${name}.png`));
  for (const file of await readdir(listingDirectory)) {
    if (/^\d{2}\.png$/u.test(file) && !kept.has(file)) await rm(path.join(listingDirectory, file));
  }
};

const publicDirectory = path.join(import.meta.dirname, "..", "public");

const readPhoto = async (name: string) =>
  `data:image/webp;base64,${(await readFile(path.join(publicDirectory, "landing-a", `${name}.webp`))).toString("base64")}`;
