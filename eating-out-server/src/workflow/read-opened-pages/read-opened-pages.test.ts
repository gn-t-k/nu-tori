import { R } from "@praha/byethrow";
import { beforeEach, describe, expect, type Mock, test, vi } from "vitest";
import type { OpenedPage } from "../../../source-worker/opened-page";
import { readHtml, table } from "../../domain/check-menu-rows/testing/check-table";
import type { AiAnswer, ReadingRequest } from "../../domain/menu-researcher";
import type { WrittenRow } from "../../domain/parse-written-row";
import { toSourceLines } from "../../domain/to-source-lines";
import { readOpenedPages } from "./index";

describe("開いた表を、AI に書き出させて確かめること", () => {
  let readRows: Mock<ReadRows>;
  beforeEach(() => {
    readRows = vi.fn<ReadRows>();
  });

  test("表に無い区分と書き漏らしが重なっても、漏れた行だけを書き直させ、先に受かった行と合わせること", async () => {
    readRows
      .mockResolvedValueOnce(answer(dishes.slice(0, 6).map((dish) => ({ ...dish, section: "冷" }))))
      .mockResolvedValueOnce(answer(dishes.slice(6)));
    expect(await read(readRows)).toMatchObject({
      failureReason: null,
      rows: dishes.map(({ name }) => ({ name, section: null })),
    });
    const [, [rewriting] = []] = readRows.mock.calls;
    expect(rewriting?.corrections).toContain("見本10番");
    expect(rewriting?.corrections).not.toContain("見本1番");
  });

  test("温と冷を区分に書いた行は、大きさを書き分けさせること", async () => {
    readRows
      .mockResolvedValueOnce(
        answer(
          hotAndCold.map(({ size, ...dish }) => ({ ...dish, section: `${size}の品`, size: "" })),
        ),
      )
      .mockResolvedValueOnce(answer(hotAndCold));
    expect(await read(readRows, tableOfHotAndCold)).toMatchObject({
      rows: hotAndCold.map(({ name, size }) => ({ name, size })),
    });
    expect(readRows.mock.calls[1]?.[0].corrections).toContain("書き分ける");
  });

  test("温と冷の片方だけを大きさ無しで書いた行は、書き直させて両方を入れること", async () => {
    readRows
      .mockResolvedValueOnce(answer(withHalfWritten))
      .mockResolvedValueOnce(
        answer([toWritten("見本丼", 700, "温"), toWritten("見本丼", 690, "冷")]),
      );
    expect((await read(readRows, tableWithHotAndCold))?.rows).toMatchObject([
      ...dishes.map(({ name }) => ({ name })),
      { name: "見本丼", size: "温", kcal: 700 },
      { name: "見本丼", size: "冷", kcal: 690 },
    ]);
    expect(readRows.mock.calls[1]?.[0].corrections).toContain("690");
  });

  test("書き直しても片方だけなら、その値を入れず、ほかの行だけを入れること", async () => {
    readRows
      .mockResolvedValueOnce(answer(withHalfWritten))
      .mockResolvedValueOnce(answer([toWritten("見本丼", 700)]));
    expect(await read(readRows, tableWithHotAndCold)).toMatchObject({
      rows: dishes.map(({ name }) => ({ name })),
      rejectedRows: [{ name: "見本丼", size: null, reason: "size_omitted" }],
    });
  });

  test("書き直しが表と合わない行ばかりでも、先に受かった表を捨てないこと", async () => {
    readRows
      .mockResolvedValueOnce(answer(withHalfWritten))
      .mockResolvedValueOnce(answer(dishes.map((dish) => ({ ...dish, kcal: "999" }))));
    expect(await read(readRows, tableWithHotAndCold)).toMatchObject({
      failureReason: null,
      rows: dishes.map(({ name }) => ({ name })),
    });
  });

  test("書き直しても漏れの多い表は、受かった行があっても入れないこと", async () => {
    readRows.mockResolvedValue(answer(dishes.slice(0, 6)));
    expect(await read(readRows)).toMatchObject({ failureReason: "value_rejected", rows: [] });
    expect(readRows).toHaveBeenCalledTimes(2);
  });
});

type ReadRows = (request: Omit<ReadingRequest, "shopName">) => Promise<AiAnswer<WrittenRow[]>>;

const answer = (value: WrittenRow[]): AiAnswer<WrittenRow[]> => ({ result: "answered", value });

const toWritten = (name: string, kcal: number, size = ""): WrittenRow => ({
  page: 0,
  section: "",
  name,
  size,
  kcal: String(kcal),
  protein: "",
  fat: "",
  carbohydrate: "",
  salt: "",
});

const dishes = Array.from({ length: 10 }, (_, index) =>
  toWritten(`見本${index + 1}番`, 500 + index),
);
const tableOfDishes = table(
  ["品名", "エネルギー(kcal)"],
  ...dishes.map(({ name, kcal }) => [name, kcal]),
);

const hotAndCold = Array.from({ length: 5 }, (_, index) => index).flatMap((index) => [
  toWritten(`見本${index + 1}番`, 500 + index, "温"),
  toWritten(`見本${index + 1}番`, 600 + index, "冷"),
]);
const tableOfHotAndCold = table(
  ["品名", "温(kcal)", "冷(kcal)"],
  ...Array.from({ length: 5 }, (_, index) => [
    `見本${index + 1}番`,
    String(500 + index),
    String(600 + index),
  ]),
);

const withHalfWritten = [...dishes, toWritten("見本丼", 700)];
const tableWithHotAndCold = table(
  ["品名", "温(kcal)", "冷(kcal)"],
  ...dishes.map(({ name, kcal }) => [name, kcal, ""]),
  ["見本丼", "700", "690"],
);

const read = async (readRows: ReadRows, html = tableOfDishes) => {
  const readings = await readOpenedPages([{ position: 0, page: open(html) }], {
    readRows,
    now: new Date("2040-10-01T00:00:00Z"),
  });
  return R.isSuccess(readings) ? readings.value[0] : undefined;
};

const open = (html: string): OpenedPage => ({
  url: "https://sample.example/menu",
  result: "opened",
  passedHosts: [],
  contentHash: "表の指紋",
  title: "見本の表",
  content: { kind: "text", lines: toSourceLines(readHtml(html)), links: [] },
});
