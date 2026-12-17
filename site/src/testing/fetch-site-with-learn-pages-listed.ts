import { env } from "cloudflare:workers";
import { siteOrigin } from "../site-origin";

export const fetchSiteWithLearnPagesListed = (
  path: string,
  init?: RequestInit,
): Promise<Response> => env.SITE_WITH_LEARN_PAGES_LISTED.fetch(new URL(path, siteOrigin), init);
