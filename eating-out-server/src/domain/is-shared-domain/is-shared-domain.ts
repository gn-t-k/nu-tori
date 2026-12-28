import { isWithinDomain } from "../is-within-domain";
import type { Domain } from "../parse-domain";

// 1つの店のものと見なせないドメイン。店が自分のサブドメインを持てるサービスは、その店のサブドメインなら公式と見る
export const isSharedDomain = (domain: Domain): boolean =>
  /^(?:ac|ad|co|ed|go|gr|lg|ne|or)\.jp$/u.test(domain) ||
  subdomainHosts.has(domain.replace(/^www\./u, "")) ||
  pathHosts.some((host) => isWithinDomain(domain, host));

const subdomainHosts: ReadonlySet<string> = new Set([
  "amebaownd.com",
  "blog.jp",
  "blogspot.com",
  "business.site",
  "crayonsite.net",
  "exblog.jp",
  "fc2.com",
  "blog.fc2.com",
  "web.fc2.com",
  "github.io",
  "goope.jp",
  "hatenablog.com",
  "hatenablog.jp",
  "jimdo.com",
  "jimdofree.com",
  "sakura.ne.jp",
  "seesaa.net",
  "shopinfo.jp",
  "stores.jp",
  "studio.site",
  "thebase.in",
  "wixsite.com",
  "wordpress.com",
  "xsrv.jp",
]);

const pathHosts = [
  "ameblo.jp",
  "facebook.com",
  "google.com",
  "instagram.com",
  "line.me",
  "linktr.ee",
  "livedoor.jp",
  "note.com",
  "peraichi.com",
  "threads.net",
  "tiktok.com",
  "twitter.com",
  "x.com",
  "youtube.com",
];
