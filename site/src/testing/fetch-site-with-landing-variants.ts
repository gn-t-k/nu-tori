import { env } from "cloudflare:workers";
import { siteOrigin } from "../site-origin";

export const fetchSiteWithLandingVariants = (path: string, init?: RequestInit): Promise<Response> =>
  env.SITE_WITH_LANDING_VARIANTS.fetch(new URL(path, siteOrigin), init);
