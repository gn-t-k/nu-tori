import { R } from "@praha/byethrow";
import { isAllowedByRobots } from "../../src/domain/is-allowed-by-robots";
import { isWithinDomain } from "../../src/domain/is-within-domain";
import type { Domain } from "../../src/domain/parse-domain";
import type { OfficialUrl } from "../../src/domain/parse-official-url";
import type { SourceFailure } from "../../src/domain/registration";
import { followRedirects, type Trip } from "./follow-redirects";
import { readBodyUpTo } from "./read-body-up-to";
import { createRobotsReader } from "./create-robots-reader";

export type SourceToRead = {
  url: OfficialUrl;
  domains: readonly Domain[];
  stoppedDomains: readonly string[];
};

export type FetchedSource = {
  body: Uint8Array;
  contentType: string;
  url: OfficialUrl;
  passedHosts: string[];
};

export const fetchSource = ({
  url,
  domains,
  stoppedDomains,
}: SourceToRead): R.ResultAsync<FetchedSource, SourceFailure> => {
  const permitUnstopped: Trip["permit"] = async (next) =>
    stoppedDomains.some((domain) => isWithinDomain(new URL(next).hostname, domain))
      ? R.fail({ reason: "stopped" })
      : R.succeed();
  const robotsTrip: Trip = {
    domains,
    signal: AbortSignal.timeout(maximumMilliseconds),
    permit: permitUnstopped,
  };
  const readRobots = createRobotsReader(robotsTrip);
  const permitUnstoppedAndAllowedByRobots: Trip["permit"] = (next) =>
    R.pipe(
      permitUnstopped(next),
      R.andThen(() => readRobots(new URL(next).hostname)),
      R.andThen((robotsText) =>
        isAllowedByRobots({ robotsText, agent: robotsAgent, url: next })
          ? R.succeed()
          : R.fail({ reason: "robots_disallowed" as const, host: new URL(next).hostname }),
      ),
    );
  return R.pipe(
    followRedirects(url, { ...robotsTrip, permit: permitUnstoppedAndAllowedByRobots }),
    R.andThen(({ response, url: finalUrl, passedHosts }) => {
      if (response.status !== 200) {
        const cause = { type: "status", status: response.status } as const;
        return R.fail({ reason: "source_error" as const, cause });
      }
      return R.pipe(
        readBodyUpTo(response, maximumBytes),
        R.andThen(({ bytes, isWhole }) =>
          isWhole
            ? R.succeed({
                body: bytes,
                contentType: response.headers.get("Content-Type") ?? "",
                url: finalUrl,
                passedHosts,
              })
            : R.fail({ reason: "source_error" as const, cause: { type: "too_large" as const } }),
        ),
      );
    }),
  );
};

const maximumMilliseconds = 30_000;
const maximumBytes = 20 * 1024 * 1024;
const robotsAgent = "nu-tori";
