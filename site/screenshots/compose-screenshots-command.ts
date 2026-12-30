import path from "node:path";
import { parseArgs } from "node:util";
import { composeListingScreenshots } from "./compose-listing-screenshots.ts";
import { downloadListingFontCss } from "./download-listing-font-css.ts";
import {
  listingScreenshotDirectory,
  mediumListingScreenshotDirectory,
} from "./listing-screenshot-directory.ts";
import { scaleListingScreenshots } from "./scale-listing-screenshots.ts";

const {
  positionals: [rawDirectory],
} = parseArgs({ allowPositionals: true });

if (rawDirectory === undefined) {
  throw new Error(
    "生の画面のフォルダを渡す: node screenshots/compose-screenshots-command.ts <フォルダ>",
  );
}

await composeListingScreenshots({
  rawDirectory: path.resolve(rawDirectory),
  listingDirectory: listingScreenshotDirectory,
  fontCss: await downloadListingFontCss(),
});
await scaleListingScreenshots({
  listingDirectory: listingScreenshotDirectory,
  mediumDirectory: mediumListingScreenshotDirectory,
});
