import { R } from "@praha/byethrow";
import { parseOfficialUrl } from "../../src/domain/parse-official-url";
import type { SourceFailure } from "../../src/domain/registration";
import { followRedirects, type Trip } from "./follow-redirects";
import { readBodyUpTo } from "./read-body-up-to";

type RobotsText = R.ResultAsync<string, SourceFailure>;

export const createRobotsReader = (trip: Trip): ((host: string) => RobotsText) => {
  const textByHost = new Map<string, RobotsText>();
  return (host) => {
    const known = textByHost.get(host);
    if (known !== undefined) return known;
    const text = readRobots(host, trip);
    textByHost.set(host, text);
    return text;
  };
};

const readRobots = (host: string, trip: Trip): RobotsText => {
  const unreachable: SourceFailure = { reason: "robots_unreachable", host };
  const url = parseOfficialUrl(`https://${host}/robots.txt`, trip);
  if (url === undefined) return Promise.resolve(R.fail(unreachable));
  return R.pipe(
    followRedirects(url, trip),
    R.andThen(({ response }): R.ResultMaybeAsync<string, SourceFailure> => {
      if (response.status >= 400 && response.status < 500) return R.succeed("");
      if (!response.ok) return R.fail(unreachable);
      return R.pipe(
        readBodyUpTo(response, maximumRobotsBytes),
        R.map(({ bytes }) => new TextDecoder().decode(bytes)),
      );
    }),
    R.mapError(() => unreachable),
  );
};

const maximumRobotsBytes = 500 * 1024;
