import {
  listingScreenshotDirectory,
  mediumListingScreenshotDirectory,
} from "./listing-screenshot-directory.ts";
import { scaleListingScreenshots } from "./scale-listing-screenshots.ts";

await scaleListingScreenshots({
  listingDirectory: listingScreenshotDirectory,
  mediumDirectory: mediumListingScreenshotDirectory,
});
