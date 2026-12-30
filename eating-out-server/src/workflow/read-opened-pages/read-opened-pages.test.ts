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

describe("字の対応が壊れた PDF を、画像として読ませること", () => {
  let readRows: Mock<ReadRows>;
  beforeEach(() => {
    readRows = vi.fn<ReadRows>(async ({ source }) =>
      answer(
        source.kind === "image" && source.pagesToRead?.first === 4
          ? [toWritten("チーズ見本丼", 863), toWritten("見本丼", 723)]
          : [toWritten("見本そば", 410)],
      ),
    );
  });

  const readPdf = async (
    rowsByPage: Record<number, string[][]>,
    pageCount = 5,
  ): Promise<{ failureReason: string | null; names: string[] } | undefined> => {
    const readings = await readOpenedPages(
      [{ position: 2, page: openPdf({ pageCount, rowsByPage }) }],
      {
        readRows,
        now: new Date("2040-10-01T00:00:00Z"),
      },
    );
    const [reading] = R.isSuccess(readings) ? readings.value : [];
    return reading && { ...reading, names: reading.rows.map(({ name }) => name) };
  };

  test("3枚ずつに分けて2回ずつ読ませ、取り出せた文字と合う行だけを残すこと", async () => {
    expect(
      await readPdf({
        1: [["チーズ見本丼", "848"]],
        3: [["見本そば", "410"]],
        4: [
          ["\u0201ーズ見本丼", "863"],
          ["見本丼", "732"],
        ],
      }),
    ).toMatchObject({
      failureReason: null,
      names: ["見本そば", "チーズ見本丼"],
      rejectedRows: [{ name: "見本丼", size: null, reason: "numbers_not_on_line" }],
    });
    expect(
      readRows.mock.calls.map(([{ source }]) => source.kind === "image" && source.pagesToRead),
    ).toEqual([
      { first: 1, last: 3 },
      { first: 4, last: 5 },
      { first: 1, last: 3 },
      { first: 4, last: 5 },
    ]);
  });

  test("文字を取り出せない PDF は、2回同じに読めた行を残すこと", async () => {
    expect((await readPdf({}))?.names).toEqual(["見本そば", "チーズ見本丼", "見本丼"]);
  });

  test("AI が持ち帰りだけの表の品とした行に、持ち帰りの区分を付けること", async () => {
    readRows.mockResolvedValue(
      answer([{ ...toWritten("見本丼", 723), section: "丼", isTakeoutOnly: true }]),
    );
    expect(await readPdf({}, 1)).toMatchObject({ rows: [{ section: "持ち帰り 丼" }] });
  });

  test("最初の答えが使えなければ、残りを頼まずに、読めなかったとすること", async () => {
    readRows.mockResolvedValue({ result: "unusable", errorType: "見本" });
    expect(await readPdf({})).toMatchObject({ failureReason: "unreadable" });
    expect(readRows).toHaveBeenCalledTimes(1);
  });

  test("途中の枚の答えが使えなければ、読めた枚の行も入れないこと", async () => {
    readRows
      .mockResolvedValueOnce(answer([toWritten("見本そば", 410)]))
      .mockResolvedValueOnce({ result: "unusable", errorType: "見本" });
    expect(await readPdf({})).toMatchObject({ failureReason: "unreadable", names: [] });
  });

  test("枚数が多すぎる PDF は、費用がかさむので読ませないこと", async () => {
    expect(await readPdf({}, 31)).toMatchObject({ failureReason: "unreadable" });
    expect(readRows).not.toHaveBeenCalled();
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

const openPdf = ({
  pageCount,
  rowsByPage,
}: {
  pageCount: number;
  rowsByPage: Record<number, string[][]>;
}): OpenedPage => ({
  url: "https://sample.example/menu.pdf",
  result: "opened",
  passedHosts: [],
  contentHash: "PDF の指紋",
  title: "",
  content: {
    kind: "image",
    mediaType: "application/pdf",
    bytes: new Uint8Array([1]),
    pageCount,
    linesByPage: Array.from({ length: pageCount }, (_, index) =>
      toSourceLines(readHtml(table(...(rowsByPage[index + 1] ?? [])))),
    ),
  },
});

const open = (html: string): OpenedPage => ({
  url: "https://sample.example/menu",
  result: "opened",
  passedHosts: [],
  contentHash: "表の指紋",
  title: "見本の表",
  content: { kind: "html", lines: toSourceLines(readHtml(html)), links: [] },
});
