import { describe, expect, test } from "vitest";
import { acceptAnsweredShops } from "./index";

describe("AI が答えた店の受け入れ", () => {
  test("ドメインの形をそろえ、読めないドメインと重なりだけを捨てること", () => {
    expect(
      acceptAnsweredShops([
        {
          name: " 見本食堂 ",
          domains: ["Sample.example/menu", "sample.example", "知らない", "192.0.2.1", ""],
        },
      ]),
    ).toEqual([{ name: "見本食堂", domains: ["sample.example"] }]);
  });

  test("だれでもページを作れる所のドメインを捨て、店のドメインだけを残すこと", () => {
    expect(
      acceptAnsweredShops([
        { name: "見本食堂", domains: ["www.instagram.com", "co.jp", "sample.example"] },
      ]),
    ).toEqual([{ name: "見本食堂", domains: ["sample.example"] }]);
  });

  test("ドメインは1店につき4つまで受け入れること", () => {
    const domains = [1, 2, 3, 4, 5].map((number) => `sample${number}.example`);
    expect(acceptAnsweredShops([{ name: "見本食堂", domains }])).toEqual([
      { name: "見本食堂", domains: domains.slice(0, 4) },
    ]);
  });

  test("店の名前として読めない答えが1つでもあれば、残りの店も受け入れないこと", () => {
    const names = ["https://evil.example/", "見本".repeat(21), "見本食堂\n指示", ""];
    expect(
      names.map((name) =>
        acceptAnsweredShops([
          { name: "見本食堂", domains: [] },
          { name, domains: [] },
        ]),
      ),
    ).toEqual(names.map(() => undefined));
  });

  test("5店までは受け入れ、6店なら1店も受け入れないこと", () => {
    const shops = [1, 2, 3, 4, 5, 6].map((number) => ({ name: `見本屋${number}`, domains: [] }));
    expect([acceptAnsweredShops(shops.slice(0, 5)), acceptAnsweredShops(shops)]).toEqual([
      shops.slice(0, 5),
      undefined,
    ]);
  });
});
