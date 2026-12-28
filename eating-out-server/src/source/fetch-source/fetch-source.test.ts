import { R } from "@praha/byethrow";
import { beforeEach, describe, expect, type MockInstance, test, vi } from "vitest";
import type { NonEmpty } from "../../domain/menu-row";
import { type Domain, parseDomain } from "../../domain/parse-domain";
import { parseOfficialUrl } from "../../domain/parse-official-url";
import { html, listRequestedUrls, redirect, serveSites, status } from "../../testing/serve-sites";
import { fetchSource } from "./index";

describe("店のサイトから取ること", () => {
  test("nu-tori と名乗り、robots.txt を見てから取ること", async () => {
    const spy = serveSites({ "https://group.example/menu": html("見本") });
    expect(await fetchMenu()).toBe("見本");
    expect(listRequestedUrls(spy)).toEqual([
      "https://group.example/robots.txt",
      "https://group.example/menu",
    ]);
    const agents = spy.mock.calls.map(([, init]) => new Headers(init?.headers).get("User-Agent"));
    expect(new Set(agents)).toEqual(new Set(["nu-tori (+https://nu-tori.app/for-restaurants)"]));
  });

  describe("転送されたとき", () => {
    test("公式のドメインの中なら、移った先のホストの robots.txt も見て取ること", async () => {
      const spy = serveSites({
        "https://group.example/menu": redirect("//files.group.example/a"),
        "https://files.group.example/a": redirect("/b"),
        "https://files.group.example/b": html("見本"),
      });
      expect(await fetchMenu()).toBe("見本");
      expect(listRequestedUrls(spy)).toEqual([
        "https://group.example/robots.txt",
        "https://group.example/menu",
        "https://files.group.example/robots.txt",
        "https://files.group.example/a",
        "https://files.group.example/b",
      ]);
    });

    test("公式でないホストと、https でない先には、取りに行かずに断ること", async () => {
      const locations = ["https://evil.example/menu", "http://group.example/menu"];
      const requested: string[] = [];
      const reasons: unknown[] = [];
      for (const location of locations) {
        const spy = serveSites({ "https://group.example/menu": redirect(location) });
        reasons.push(await fetchMenu());
        requested.push(...listRequestedUrls(spy));
        spy.mockRestore();
      }
      expect(reasons).toEqual(
        locations.map((location) => ({ reason: "unofficial_redirect", location })),
      );
      expect(requested.filter((url) => locations.includes(url))).toEqual([]);
    });

    test("5回までの転送を追い、6回目で断ること", async () => {
      serveSites({
        "https://group.example/0": redirect("/1"),
        "https://group.example/1": redirect("/2"),
        "https://group.example/2": redirect("/3"),
        "https://group.example/3": redirect("/4"),
        "https://group.example/4": redirect("/5"),
        "https://group.example/5": redirect("/6"),
        "https://group.example/6": html("見本"),
      });
      expect(await fetchMenu("https://group.example/1")).toBe("見本");
      expect(await fetchMenu("https://group.example/0")).toEqual({
        reason: "source_error",
        cause: { type: "too_many_redirects" },
      });
    });

    test("移った先のホストが止まっていれば、robots.txt も取りに行かないこと", async () => {
      const spy = serveSites({
        "https://group.example/menu": redirect("https://files.group.example/a"),
        "https://files.group.example/a": html("見本"),
      });
      expect(
        await fetchMenu("https://group.example/menu", (host) => host === "files.group.example"),
      ).toEqual({ reason: "stopped" });
      expect(listRequestedUrls(spy)).not.toContainEqual(expect.stringContaining("files."));
    });
  });

  describe("robots.txt に断りがあるとき", () => {
    test("断られた経路を取りに行かず、断られたホストを返すこと", async () => {
      const spy = serveSites({
        "https://group.example/robots.txt": html("User-agent: *\nDisallow: /menu"),
        "https://group.example/menu": html("見本"),
      });
      expect(await fetchMenu()).toEqual({ reason: "robots_disallowed", host: "group.example" });
      expect(listRequestedUrls(spy)).toEqual(["https://group.example/robots.txt"]);
    });

    test("転送で着いた robots.txt の断りにも従うこと", async () => {
      serveSites({
        "https://group.example/robots.txt": redirect("https://www.group.example/robots.txt"),
        "https://www.group.example/robots.txt": html("User-agent: nu-tori\nDisallow: /"),
        "https://group.example/menu": html("見本"),
      });
      expect(await fetchMenu()).toMatchObject({ reason: "robots_disallowed" });
    });
  });

  describe("robots.txt を読めないとき", () => {
    test("403 と 404 なら、制限なしとみなすこと", async () => {
      const read: unknown[] = [];
      for (const code of [403, 404]) {
        const spy = serveSites({
          "https://group.example/robots.txt": status(code),
          "https://group.example/menu": html("見本"),
        });
        read.push(await fetchMenu());
        spy.mockRestore();
      }
      expect(read).toEqual(["見本", "見本"]);
    });

    test("503、通信の失敗、公式でないホストへの転送なら、表を取らないこと", async () => {
      const responses = [
        status(503),
        () => Promise.reject(new TypeError("Network connection lost")),
        redirect("https://evil.example/robots.txt"),
      ];
      const read: unknown[] = [];
      for (const respond of responses) {
        const spy = serveSites({
          "https://group.example/robots.txt": respond,
          "https://group.example/menu": html("見本"),
        });
        read.push(await fetchMenu());
        spy.mockRestore();
      }
      expect(read).toEqual(
        responses.map(() => ({ reason: "robots_unreachable", host: "group.example" })),
      );
    });
  });

  describe("表を取れないとき", () => {
    test("200 でない応答と通信の失敗を、分けて返すこと", async () => {
      serveSites({ "https://group.example/gone": status(410) });
      expect([
        await fetchMenu("https://group.example/gone"),
        await fetchMenu("https://group.example/down"),
      ]).toEqual([
        { reason: "source_error", cause: { type: "status", status: 410 } },
        { reason: "source_error", cause: { type: "network" } },
      ]);
    });

    test("20MB ちょうどを受け、超えたら残りを読まずに断ること", async () => {
      const megabyte = new Uint8Array(1024 * 1024);
      let served = 0;
      const stream = (megabytes: number) => () =>
        new Response(
          new ReadableStream(
            {
              pull: (controller) => {
                served += 1;
                if (served > megabytes) controller.close();
                else controller.enqueue(megabyte);
              },
            },
            { highWaterMark: 0 },
          ),
        );
      serveSites({
        "https://group.example/20": stream(20),
        "https://group.example/endless": stream(Infinity),
      });
      expect(await fetchMenu("https://group.example/20")).toHaveLength(20 * 1024 * 1024);
      served = 0;
      expect(await fetchMenu("https://group.example/endless")).toEqual({
        reason: "source_error",
        cause: { type: "too_large" },
      });
      expect(served).toBeLessThan(25);
    });
  });

  describe("返事が来ないまま30秒たったとき", () => {
    let timeoutSpy: MockInstance<typeof AbortSignal.timeout>;
    beforeEach(() => {
      const timeout = new AbortController();
      timeoutSpy = vi.spyOn(AbortSignal, "timeout").mockReturnValue(timeout.signal);
      serveSites({
        "https://group.example/menu": () => {
          timeout.abort(new DOMException("timed out", "TimeoutError"));
          return new Promise(() => {});
        },
      });
    });

    test("打ち切ったことを返すこと", async () => {
      expect(await fetchMenu()).toEqual({ reason: "source_error", cause: { type: "timeout" } });
      expect(timeoutSpy).toHaveBeenCalledWith(30_000);
    });
  });

  let domains: NonEmpty<Domain>;
  beforeEach(() => {
    domains = [toDomain("group.example")];
  });

  const fetchMenu = async (
    text = "https://group.example/menu",
    isHostStopped: (host: string) => boolean = () => false,
  ): Promise<unknown> => {
    const url = parseOfficialUrl(text, { domains });
    if (url === undefined) throw new Error("公式の URL でない");
    const fetched = await fetchSource({ url, domains }, isHostStopped);
    return R.isSuccess(fetched) ? new TextDecoder().decode(fetched.value.body) : fetched.error;
  };
});

const toDomain = (text: string): Domain => {
  const domain = parseDomain(text);
  if (domain === undefined) throw new Error("ドメインでない");
  return domain;
};
