import { R } from "@praha/byethrow";
import { describe, expect, test } from "vitest";
import type { SourcePage } from "../../src/domain/source-page";
import { toSourceLines } from "../../src/domain/to-source-lines";
import { readHtmlPages } from "./index";

describe("HTML の表の読み方", () => {
  test("セルを列の順に並べ、表の外の文字と行を分けること", () => {
    expect(
      readLines(
        "<h1>栄養の<b>一覧</b></h1><p>2026年12月1日<br>現在</p><table><tr><th>品名<th>熱量</tr><tr><td>見本丼</td><td>650</td></tr></table><footer>見本</footer>",
      ),
    ).toEqual(["栄養の一覧", "2026年12月1日", "現在", "品名   熱量", "見本丼   650", "見本"]);
  });

  test("行をまたぐセルの文字を、またぐ行のすべてに置くこと", () => {
    expect(
      readLines(
        "<table><tr><td rowspan=2>見本丼</td><td>並盛</td><td>650</td></tr><tr><td>大盛</td><td>820</td></tr><tr><td>見本そば</td><td></td><td>410</td></tr></table>",
      ),
    ).toEqual(["見本丼   並盛   650", "見本丼   大盛   820", "見本そば   410"]);
  });

  test("列をまたぐ見出しと、行をまたぐセルがあっても、数字を見出しの真下に置くこと", () => {
    const [page] = readPages(
      "<table><tr><th rowspan=2>品名</th><th colspan=2>エネルギー</th></tr><tr><th>温</th><th>冷</th></tr><tr><td>見本そば</td><td>410</td><td>380</td></tr></table>",
    );
    const findColumn = (text: string) => page?.cells.find((cell) => cell.text === text);
    expect([findColumn("410")?.x, findColumn("380")?.x]).toEqual([
      findColumn("温")?.x,
      findColumn("冷")?.x,
    ]);
    expect(findColumn("エネルギー")).toMatchObject({ x: findColumn("温")?.x, width: 3 });
  });

  test("rowspan が 0 のセルを、行のまとまりの終わりまで置き、次のまとまりに続けないこと", () => {
    expect(
      readLines(
        "<table><tbody><tr><td rowspan=0>見本丼</td><td>650</td></tr><tr><td>820</td></tr><tr><td>990</td></tr></tbody><tbody><tr><td>410</td></tr></tbody></table>",
      ),
    ).toEqual(["見本丼   650", "見本丼   820", "見本丼   990", "410"]);
  });

  test("上付きと下付きの文字を、前の数字につながず、行も分けないこと", () => {
    expect(
      readLines(
        "<p>値は 2.5<sup>1</sup> から</p><table><tr><td>見本丼</td><td>2.5<sup>1</sup></td><td>650<sub>2</sub></td></tr></table>",
      ),
    ).toEqual(["値は 2.5 1 から", "見本丼   2.5 1   650 2"]);
  });

  test("見えない文字（スクリプト、スタイル、動かないときの案内）を読まないこと", () => {
    expect(
      readLines(
        "<head><title>題</title></head><script>var a = 1;</script><noscript>動かしてください</noscript><table><tr><td><style>.a{}</style>見本丼</td><td>650</td></tr></table>",
      ),
    ).toEqual(["見本丼   650"]);
  });

  test("配置のための表の中にある表を、表として読むこと", () => {
    expect(
      readLines(
        "<table><tr><td>案内<table><tr><td>見本丼</td><td>650</td></tr></table></td><td>横</td></tr></table>",
      ),
    ).toEqual(["案内", "見本丼   650", "横"]);
  });

  test("tr を閉じ忘れた見出しのあとの行を、別の行にすること", () => {
    expect(
      readLines(
        "<table><thead><tr><th>品名</th><th>熱量</th><tbody><tr><td>見本丼</td><td>650</td></tr></tbody></table>",
      ),
    ).toEqual(["品名   熱量", "見本丼   650"]);
  });

  test("見出しのまとまりの行数より大きい rowspan を、次のまとまりの行に続けないこと", () => {
    expect(
      readLines(
        "<table><thead><tr><th rowspan=2>品名</th><th rowspan=2>熱量</th></tr></thead><tbody><tr><td>見本丼</td><td>650</td></tr></tbody></table>",
      ),
    ).toEqual(["品名   熱量", "見本丼   650"]);
  });

  test("小さなページでも、rowspan で文字が大きく膨らむ表は、広げずに unreadable にすること", () => {
    const pages = [
      spanningTable("見本丼", 100, 1000),
      spanningTable("見".repeat(10_000), 1, 1000),
      spanningTable("見本丼", 1, 1000).repeat(100),
    ];
    expect(pages.map(readHtmlPages)).toEqual(
      pages.map(() => R.fail({ reason: "unreadable" as const })),
    );
    expect(readLines(spanningTable("見本丼", 3, 2000))).toHaveLength(2001);
  });

  test("文字の参照と全角の空白を、文字に直すこと", () => {
    expect(
      readLines("<table><tr><td>見本&amp;&#x4E3C;&nbsp;</td><td>650</td></tr></table>"),
    ).toEqual(["見本&丼   650"]);
  });
});

const spanningTable = (text: string, spans: number, rows: number): string =>
  `<table><tr>${`<td rowspan=0>${text}</td>`.repeat(spans)}</tr>${"<tr><td>650</td></tr>".repeat(rows)}</table>`;

const readPages = (html: string): SourcePage[] => {
  const reading = readHtmlPages(html);
  if (R.isFailure(reading)) throw new Error(reading.error.reason);
  return reading.value;
};

const readLines = (html: string): string[] =>
  toSourceLines(readPages(html)).map(({ text }) => text);
