import { describe, expect, test } from "vitest";
import { computeRequester } from "./compute-requester";

describe("外食サーバーに渡す、頼んだ人の符号", () => {
  test("日本の同じ日のあいだは変わらず、日が変わるか人が違えば変わり、アカウント ID を含まないこと", async () => {
    const morning = new Date("2040-10-08T00:00:00+09:00");
    const night = new Date("2040-10-08T23:59:59+09:00");
    const nextDay = new Date("2040-10-09T00:00:00+09:00");
    const requester = await computeRequester("見本のアカウント", morning);
    expect(await computeRequester("見本のアカウント", night)).toBe(requester);
    expect(await computeRequester("見本のアカウント", nextDay)).not.toBe(requester);
    expect(await computeRequester("別のアカウント", morning)).not.toBe(requester);
    expect(requester).toMatch(/^[0-9a-f]{64}$/u);
  });
});
