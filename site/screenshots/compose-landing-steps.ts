import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser } from "playwright";
import { encodeWebp } from "./encode-webp.ts";
import { assertRawScreens } from "./assert-raw-screens.ts";
import { framedScreenHtml } from "./framed-screen-html.ts";
import { loadBezel, type Bezel } from "./load-bezel.ts";
import { pngDataUrl } from "./png-data-url.ts";
import { withIsolatedPage } from "./with-isolated-page.ts";

// 名前は撮る UI テストとの約束（仕様 #853 の「撮る画面」）
const landingStepScreens = ["step-weigh", "step-photo", "step-guide"] as const;

export const composeLandingSteps = async ({
  rawDirectory,
  bezelPath,
  publicDirectory,
  stepShotsPath,
}: {
  rawDirectory: string;
  bezelPath: string;
  publicDirectory: string;
  stepShotsPath: string;
}): Promise<void> => {
  await assertRawScreens(rawDirectory, landingStepScreens);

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

const siteCssPath = path.join(import.meta.dirname, "..", "public", "site.css");

type LandingStepShots = Record<
  (typeof landingStepScreens)[number],
  { src: string; width: number; height: number }
>;
