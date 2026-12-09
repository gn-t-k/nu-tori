import { env } from "cloudflare:workers";
import { siteOrigin } from "../site-origin";

export const fetchSite = (path: string, init?: RequestInit): Promise<Response> =>
  env.SITE.fetch(new URL(path, siteOrigin), init);
