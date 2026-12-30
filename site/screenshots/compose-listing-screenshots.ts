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
        "shop-advice": await readScreen("shop-advice"),
        "text-meal": await readScreen("text-meal"),
        dish: await readScreen("dish"),
        "step-guide": await readScreen("step-guide"),
        "weight-trend": await readScreen("weight-trend"),
        "meal-feedback": await readScreen("meal-feedback"),
        "amount-question": await readScreen("amount-question"),
        "personal-note-remembered": await readScreen("personal-note-remembered"),
        "personal-notes": await readScreen("personal-notes"),
        "usual-dish-chosen": await readScreen("usual-dish-chosen"),
        "widget-medium": await readScreen("widget-medium"),
        "widget-small": await readScreen("widget-small"),
      },
      curryPhoto: await readPhoto("curry"),
      granolaBarPhoto: await readPhoto("granola-bar"),
    },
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
        await fitTexts(page);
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

const fitTexts = async (page: Page) => {
  await page.evaluate(
    ({ textWidth, texts }) => {
      for (const { selector, largest } of texts) {
        for (const text of document.querySelectorAll<HTMLElement>(selector)) {
          text.style.fontSize = "100px";
          const fitting = Math.floor((textWidth / text.getBoundingClientRect().width) * 100);
          text.style.fontSize = `${Math.min(fitting, largest)}px`;
        }
      }
    },
    {
      textWidth: 1180,
      texts: [
        { selector: "h1", largest: 280 },
        { selector: ".caption", largest: 62 },
      ],
    },
  );
};

const removeDroppedScreenshots = async (listingDirectory: string) => {
  const kept = new Set(appStoreScreenshots.map(({ name }) => `${name}.png`));
  for (const file of await readdir(listingDirectory)) {
    if (/^\d{2}\.png$/u.test(file) && !kept.has(file)) await rm(path.join(listingDirectory, file));
  }
};

const publicDirectory = path.join(import.meta.dirname, "..", "public");

const readPhoto = async (name: string) =>
  `data:image/webp;base64,${(await readFile(path.join(publicDirectory, "landing-a", `${name}.webp`))).toString("base64")}`;
