import { isWithinDomain } from "../is-within-domain";
import type { Domain } from "../parse-domain";

export type OfficialUrl = string & { readonly __brand: "OfficialUrl" };

export const parseOfficialUrl = (
  text: string,
  { base, domains }: { base?: OfficialUrl; domains: readonly Domain[] },
): OfficialUrl | undefined => {
  const url = URL.parse(text, base);
  if (url === null) return undefined;
  url.hash = "";
  return isOfficialUrl(url.href, domains) ? url.href : undefined;
};

const isOfficialUrl = (href: string, domains: readonly Domain[]): href is OfficialUrl => {
  const { protocol, username, password, port, hostname } = new URL(href);
  return (
    protocol === "https:" &&
    username === "" &&
    password === "" &&
    port === "" &&
    domains.some((domain) => isWithinDomain(hostname, domain))
  );
};
