import { env } from "cloudflare:workers";
import { siteOrigin } from "../site-origin";

export const fetchSiteWithoutLandingVariants = (
  path: string,
  init?: RequestInit,
): Promise<Response> => env.SITE_WITHOUT_LANDING_VARIANTS.fetch(new URL(path, siteOrigin), init);
