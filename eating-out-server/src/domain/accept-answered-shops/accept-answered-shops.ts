import { isSharedDomain } from "../is-shared-domain";
import { isShopName } from "../is-shop-name";
import { type Domain, parseDomain } from "../parse-domain";
import type { AnsweredShop } from "../shop-identifier";

export type IdentifiedShop = { name: string; domains: Domain[] };

export const acceptAnsweredShops = (shops: readonly AnsweredShop[]): IdentifiedShop[] | undefined =>
  shops.length <= maximumShops && shops.every(({ name }) => isShopName(name))
    ? shops.map(({ name, domains }) => ({ name: name.trim(), domains: acceptDomains(domains) }))
    : undefined;

const acceptDomains = (domains: readonly string[]): Domain[] =>
  [...new Set(domains.map(parseDomain))]
    .filter((domain) => domain !== undefined)
    .filter((domain) => !isSharedDomain(domain))
    .slice(0, maximumDomainsPerShop);

const maximumShops = 5;
const maximumDomainsPerShop = 4;
