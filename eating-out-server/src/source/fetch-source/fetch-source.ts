import { R } from "@praha/byethrow";
import { isAllowedByRobots } from "../../domain/is-allowed-by-robots";
import type { OfficialUrl } from "../../domain/parse-official-url";
import type { SourceFailure, SourceRequest } from "../../domain/registration";
import { followRedirects, type Trip } from "./follow-redirects";
import { readBodyUpTo } from "./read-body-up-to";
import { createRobotsReader } from "./create-robots-reader";

export type FetchedSource = {
  body: Uint8Array;
  contentType: string;
  url: OfficialUrl;
  passedHosts: string[];
};

export const fetchSource = (
  { url, domains }: Pick<SourceRequest, "url" | "domains">,
  isHostStopped: (host: string) => boolean,
): R.ResultAsync<FetchedSource, SourceFailure> => {
  const trip: Trip = {
    domains,
    signal: AbortSignal.timeout(maximumMilliseconds),
    permit: async (next) =>
      isHostStopped(new URL(next).hostname) ? R.fail({ reason: "stopped" }) : R.succeed(),
  };
  const readRobots = createRobotsReader(trip);
  const permit: Trip["permit"] = (next) =>
    R.pipe(
      trip.permit(next),
      R.andThen(() => readRobots(new URL(next).hostname)),
      R.andThen((robots) =>
        isAllowedByRobots(robots, robotsAgent, next)
          ? R.succeed()
          : R.fail({ reason: "robots_disallowed" as const, host: new URL(next).hostname }),
      ),
    );
  return R.pipe(
    followRedirects(url, { ...trip, permit }),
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
