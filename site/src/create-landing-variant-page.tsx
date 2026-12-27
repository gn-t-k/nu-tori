import type { FC } from "hono/jsx";
import { appStoreCampaignUrl } from "./app-store-campaign-url";
import type { AppStoreListing } from "./app-store-listing";
import { isLandingVariantName } from "./is-landing-variant-name";
import type { SitePage } from "./site-page";

export const createLandingVariantPage = ({
  variant,
  listing,
  title,
  description,
  Content,
}: {
  variant: string;
  listing: AppStoreListing;
  title: string;
  description: string;
  Content: FC<{ appStoreUrl: string }>;
}): SitePage => {
  if (!isLandingVariantName(variant)) {
    throw new Error(`LP の版の名前は英小文字と数字だけにする: ${variant}`);
  }
  const appStoreUrl = appStoreCampaignUrl(listing, `lp-${variant}`);
  return {
    outputPath: `/_lp/${variant}/`,
    title,
    description,
    kind: "landing",
    Content: () => <Content appStoreUrl={appStoreUrl} />,
  };
};
