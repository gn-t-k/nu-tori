import { match } from "ts-pattern";
import { normalizeName } from "../normalize-name";
import { isWithinDomain } from "../is-within-domain";
import type { StopTarget } from "../stop-target";

export type StoppableShop = { names: string[]; domains: string[] };

export const isHitByStop = (target: StopTarget, shop: StoppableShop): boolean =>
  match(target)
    .with({ scope: "service" }, () => true)
    .with({ scope: "shop" }, (stop) =>
      shop.names.some((name) => normalizeName(name) === normalizeName(stop.shop)),
    )
    .with({ scope: "domain" }, (stop) =>
      shop.domains.some((domain) => isWithinDomain(domain, stop.domain)),
    )
    .exhaustive();
