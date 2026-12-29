import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { composeListingScreenshots } from "./compose-listing-screenshots.ts";
import { readPngSize } from "./testing/read-png-size.ts";
import { writePng } from "./testing/write-png.ts";

describe("掲載用のスクリーンショット", () => {
  let workDirectory: string;
  let listingDirectory: string;

  const compose = async (rawScreens: readonly string[]) => {
    const rawDirectory = path.join(workDirectory, "raw");
    await mkdir(rawDirectory);
    for (const name of rawScreens) {
      await writePng({
        filePath: path.join(rawDirectory, `${name}.png`),
        width: 1320,
        height: 2868,
        colorAt: () => [52, 120, 246, 255],
      });
    }
    await composeListingScreenshots({ rawDirectory, listingDirectory, fontCss: "" });
  };

  beforeEach(async () => {
    workDirectory = await mkdtemp(path.join(tmpdir(), "compose-listing-screenshots-"));
    listingDirectory = path.join(workDirectory, "listing");
  });

  afterEach(async () => {
    await rm(workDirectory, { recursive: true, force: true });
  });

  describe("生の画面がそろい、前の並びの09が残っているとき", () => {
    beforeEach(async () => {
      await mkdir(listingDirectory);
      await writePng({
        filePath: path.join(listingDirectory, "09.png"),
        width: 1,
        height: 1,
        colorAt: () => [0, 0, 0, 255],
      });
      await compose(allRawScreens);
    });

    test("01 から 08 の8枚だけにすること", async () => {
      const files = await readdir(listingDirectory);
      expect(files.toSorted()).toEqual(listingFiles);
    });

    // App Store の iPhone の 6.9 インチの大きさで、アルファのチャンネルを持たない PNG
    test("1320×2868 の透過なしで書き出すこと", async () => {
      for (const file of listingFiles) {
        const size = await readPngSize(path.join(listingDirectory, file));
        expect(size).toEqual({ width: 1320, height: 2868, hasAlpha: false });
      }
    });
  });

  describe("生の画面が足りないとき", () => {
    test("足りない名前を挙げて止まること", async () => {
      const rawScreens = allRawScreens.filter(
        (name) => name !== "text-meal" && name !== "weekly-review",
      );
      await expect(compose(rawScreens)).rejects.toThrow(/text-meal, weekly-review/u);
    });
  });
});

const listingFiles = [
  "01.png",
  "02.png",
  "03.png",
  "04.png",
  "05.png",
  "06.png",
  "07.png",
  "08.png",
];

const allRawScreens = [
  "photo-estimated",
  "nutrition-label",
  "text-meal",
  "dish",
  "step-weigh",
  "step-guide",
  "weight-trend",
  "weekly-review",
  "meal-correction",
  "meal-feedback",
  "amount-question",
  "usual-dishes",
  "personal-note-remembered",
  "personal-notes",
];
