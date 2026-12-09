import { AppStoreBadge } from "../app-store-badge";
import { appStoreListing } from "../app-store-listing";
import { createLandingVariantPage } from "../create-landing-variant-page";
import { createSiteApp } from "../create-site-app";
import { createLearnPages } from "../learn/create-learn-pages";
import { learnArticles } from "../learn/learn-articles";
import { learnPages } from "../learn/learn-pages";
import { sitePages } from "../site-pages";

const testVariantPage = createLandingVariantPage({
  variant: "b",
  listing: appStoreListing,
  title: "nu-tori",
  description: "テストだけの LP の版です。",
  Content: ({ appStoreUrl }) => <AppStoreBadge href={appStoreUrl} />,
});

const listedLearnPages = createLearnPages(learnArticles, { listed: true });

export default createSiteApp([
  ...sitePages.flatMap((page) =>
    page === learnPages[0] ? listedLearnPages : learnPages.includes(page) ? [] : [page],
  ),
  testVariantPage,
]);
