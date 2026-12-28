import { R } from "@praha/byethrow";
import { type OfficialUrl, parseOfficialUrl } from "../../src/domain/parse-official-url";
import type { Domain } from "../../src/domain/parse-domain";
import type { SourceFailure } from "../../src/domain/registration";
import { toSourceFailure } from "./to-source-failure";

export type Trip = {
  domains: readonly Domain[];
  signal: AbortSignal;
  permit: (url: OfficialUrl) => R.ResultAsync<void, SourceFailure>;
};

export type Arrival = { response: Response; url: OfficialUrl; passedHosts: string[] };

export const followRedirects = (
  url: OfficialUrl,
  trip: Trip,
  redirectsLeft = maximumRedirects,
): R.ResultAsync<Arrival, SourceFailure> => {
  const { hostname } = new URL(url);
  return R.pipe(
    trip.permit(url),
    R.andThen(() => send(url, trip.signal)),
    R.andThen(async (response): R.ResultAsync<Arrival, SourceFailure> => {
      const location = response.headers.get("Location");
      if (!redirectStatuses.has(response.status) || location === null) {
        return R.succeed({ response, url, passedHosts: [hostname] });
      }
      await response.body?.cancel();
      if (redirectsLeft === 0) {
        return R.fail({ reason: "source_error", cause: { type: "too_many_redirects" } });
      }
      const next = parseOfficialUrl(location, { base: url, domains: trip.domains });
      return next === undefined
        ? R.fail({ reason: "unofficial_redirect", location })
        : R.pipe(
            followRedirects(next, trip, redirectsLeft - 1),
            R.map((arrival) => ({
              ...arrival,
              passedHosts: [hostname, ...arrival.passedHosts],
            })),
          );
    }),
  );
};

const send = (url: OfficialUrl, signal: AbortSignal): R.ResultAsync<Response, SourceFailure> =>
  fetch(url, {
    signal,
    redirect: "manual",
    cache: "no-store",
    headers: { "User-Agent": "nu-tori (+https://nu-tori.app/for-restaurants)" },
  }).then(
    (response) => R.succeed(response),
    (error: unknown) => R.fail(toSourceFailure(error)),
  );

const maximumRedirects = 5;
const redirectStatuses = new Set([301, 302, 303, 307, 308]);
