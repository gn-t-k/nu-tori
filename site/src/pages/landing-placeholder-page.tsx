import { landingPageHead } from "../landing-page-head";
import type { SitePage } from "../site-page";

export const landingPlaceholderPage: SitePage = {
  outputPath: "/_lp/_placeholder/",
  ...landingPageHead,
  kind: "landing",
  Content: () => (
    <>
      <h1>nu-tori</h1>
      <p>{landingPageHead.description}</p>
    </>
  ),
};
