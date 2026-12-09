import path from "node:path";

export const listingScreenshotDirectory = path.join(
  import.meta.dirname,
  "..",
  "src",
  "app-store-screenshot-images",
);

export const mediumListingScreenshotDirectory = path.join(listingScreenshotDirectory, "medium");
