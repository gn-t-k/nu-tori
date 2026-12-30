import { beforeEach, describe, expect, test, vi } from "vitest";
import { fetchClientMetadataResource, isAllowedClientMetadataUrl } from "./index";

describe("つなぐ相手のメタデータを取りに行ってよいか", () => {
  test("Claude と ChatGPT の https の URL は、よいこと", () => {
    expect(
      ["https://claude.ai/oauth/client.json", "https://chatgpt.com/oauth/client.json"].map(
        isAllowedClientMetadataUrl,
      ),
    ).toEqual([true, true]);
  });

  test("ほかのホスト、似せたホスト、別のポート、http は、いけないこと", () => {
    expect(
      [
        "https://example.com/client.json",
        "https://claude.ai.example.com/client.json",
        "https://claude.ai@example.com/client.json",
        "https://evil.claude.ai/client.json",
        "https://claude.ai:8443/client.json",
        "http://claude.ai/client.json",
        "https://169.254.169.254/client.json",
        "claude.ai",
      ].map(isAllowedClientMetadataUrl),
    ).toEqual(Array.from({ length: 8 }, () => false));
  });
});

describe("つなぐ相手のメタデータを取りに行く", () => {
  describe("相手がほかのホストへ転送するとき", () => {
    let fetchSpy: ReturnType<typeof mockFetchRedirect>;
    beforeEach(() => {
      fetchSpy = mockFetchRedirect();
    });

    test("転送を追わず、その応答をそのまま返すこと", async () => {
      const response = await fetchClientMetadataResource("https://claude.ai/oauth/client.json");
      expect({ status: response.status, calls: fetchSpy.mock.calls.length }).toEqual({
        status: 302,
        calls: 1,
      });
      expect(fetchSpy).toHaveBeenCalledWith(expect.objectContaining({ redirect: "manual" }));
    });

    test("許していないホストには、要求を出さずに失敗すること", async () => {
      await expect(fetchClientMetadataResource("https://example.com/client.json")).rejects.toThrow(
        "許していないホスト",
      );
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });
});

const mockFetchRedirect = () =>
  vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(
      new Response(null, { status: 302, headers: { location: "https://example.com/" } }),
    );
