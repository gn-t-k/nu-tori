import { AppStoreBadge } from "../app-store-badge";
import { appStoreListing } from "../app-store-listing";
import { createLandingVariantPage } from "../create-landing-variant-page";
import { createSiteApp } from "../create-site-app";
import { createSitePages } from "../create-site-pages";
import { createLearnPages } from "../learn/create-learn-pages";
import { learnArticles } from "../learn/learn-articles";

const testVariantPage = createLandingVariantPage({
  variant: "b",
  listing: appStoreListing,
  title: "nu-tori",
  description: "テストだけの LP の版です。",
  Content: ({ appStoreUrl }) => <AppStoreBadge href={appStoreUrl} />,
});

export default createSiteApp([
  ...createSitePages(createLearnPages(learnArticles, { listed: true })),
  testVariantPage,
]);
