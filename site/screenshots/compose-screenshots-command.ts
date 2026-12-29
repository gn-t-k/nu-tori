import { access } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { composeLandingSteps } from "./compose-landing-steps.ts";
import { composeListingScreenshots } from "./compose-listing-screenshots.ts";
import { downloadListingFontCss } from "./download-listing-font-css.ts";
import {
  listingScreenshotDirectory,
  mediumListingScreenshotDirectory,
} from "./listing-screenshot-directory.ts";
import { scaleListingScreenshots } from "./scale-listing-screenshots.ts";

const siteDirectory = path.join(import.meta.dirname, "..");

// Apple の枠は使用許諾で配り直せないので、リポジトリに置かず、開発者が .gitignore した置き場に置く（site/AGENTS.md「合成する」）
const defaultBezelPath = path.join(siteDirectory, "screenshots", "bezel", "iphone.png");

const {
  positionals: [rawDirectory],
  values: {
    bezel: bezelPath = defaultBezelPath,
    "landing-only": landingOnly = false,
    "listing-only": listingOnly = false,
  },
} = parseArgs({
  allowPositionals: true,
  options: {
    bezel: { type: "string" },
    "landing-only": { type: "boolean" },
    "listing-only": { type: "boolean" },
  },
});

if (rawDirectory === undefined || (landingOnly && listingOnly)) {
  throw new Error(
    "生の画面のフォルダを渡す: node screenshots/compose-screenshots-command.ts <フォルダ> [--bezel <枠の PNG>] [--landing-only | --listing-only]",
  );
}

if (!listingOnly) {
  await access(bezelPath).catch(() => {
    throw new Error(
      `端末の枠が無い: ${bezelPath}。Apple Design Resources の iPhone の枠の PNG を置く（site/AGENTS.md「合成する」）`,
    );
  });
  await composeLandingSteps({
    rawDirectory: path.resolve(rawDirectory),
    bezelPath: path.resolve(bezelPath),
    publicDirectory: path.join(siteDirectory, "public"),
    stepShotsPath: path.join(siteDirectory, "src", "pages", "landing-a", "step-shots.json"),
  });
}
if (!landingOnly) {
  await composeListingScreenshots({
    rawDirectory: path.resolve(rawDirectory),
    listingDirectory: listingScreenshotDirectory,
    fontCss: await downloadListingFontCss(),
  });
  await scaleListingScreenshots({
    listingDirectory: listingScreenshotDirectory,
    mediumDirectory: mediumListingScreenshotDirectory,
  });
}
