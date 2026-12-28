import { match } from "ts-pattern";
import { normalizeName } from "../normalize-name";
import type { StopTarget } from "../stop-target";

export type StoppableShop = { name: string; domains: string[] };

export const isHitByStop = (target: StopTarget, shop: StoppableShop): boolean =>
  match(target)
    .with({ scope: "service" }, () => true)
    .with({ scope: "shop" }, (stop) => normalizeName(stop.shop) === normalizeName(shop.name))
    .with({ scope: "domain" }, (stop) =>
      shop.domains.some((domain) => domain === stop.domain || domain.endsWith(`.${stop.domain}`)),
    )
    .exhaustive();
