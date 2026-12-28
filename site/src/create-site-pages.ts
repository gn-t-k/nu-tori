import { announcementsPage } from "./pages/announcements-page";
import { dailyGuidePage } from "./pages/daily-guide-page";
import { forRestaurantsPage } from "./pages/for-restaurants-page";
import { landingAPage } from "./pages/landing-a-page";
import { landingPlaceholderPage } from "./pages/landing-placeholder-page";
import { legalPage } from "./pages/legal-page";
import { notFoundPage } from "./pages/not-found-page";
import { privacyPage } from "./pages/privacy-page";
import { supportPage } from "./pages/support-page";
import { termsPage } from "./pages/terms-page";
import type { SitePage } from "./site-page";

export const createSitePages = (learnPages: readonly SitePage[]): readonly SitePage[] => [
  landingPlaceholderPage,
  landingAPage,
  privacyPage,
  termsPage,
  legalPage,
  supportPage,
  forRestaurantsPage,
  ...learnPages,
  dailyGuidePage,
  announcementsPage,
  notFoundPage,
];
