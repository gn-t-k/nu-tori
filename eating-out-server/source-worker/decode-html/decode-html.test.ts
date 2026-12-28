import { describe, expect, test } from "vitest";
import { decodeHtml } from "./index";

describe("HTML の文字の符号", () => {
  test("応答の見出しの符号で読むこと", () => {
    expect(decodeHtml(shiftJisMihon, "text/html; charset=Shift_JIS")).toBe("見本");
  });

  test("見出しに無ければ、meta の符号で読むこと", () => {
    const metas = ['<meta charset="shift_jis">', "<META content='text/html; charset=x-sjis'>"];
    expect(
      metas.map((meta) =>
        decodeHtml(
          new Uint8Array([...new TextEncoder().encode(meta), ...shiftJisMihon]),
          "text/html",
        ),
      ),
    ).toEqual(metas.map((meta) => `${meta}見本`));
  });

  test("どこにも無いときと、知らない符号のときは、UTF-8 で読むこと", () => {
    const bytes = new TextEncoder().encode("\uFEFF見本");
    expect([decodeHtml(bytes, "text/html"), decodeHtml(bytes, "text/html; charset=mihon")]).toEqual(
      ["見本", "見本"],
    );
  });

  test("どこにも無く、UTF-8 として読めなければ、Shift_JIS か EUC-JP のうち読めるほうで読むこと", () => {
    const encoded = [shiftJisMihon, eucJpMihon].map((mihon) => [
      ...new TextEncoder().encode("<p>650kcal</p>"),
      ...mihon,
    ]);
    expect(encoded.map((bytes) => decodeHtml(new Uint8Array(bytes), "text/html"))).toEqual([
      "<p>650kcal</p>見本",
      "<p>650kcal</p>見本",
    ]);
  });

  test("UTF-8 でも EUC-JP でも読める文字を、UTF-8 で読むこと", () => {
    expect(decodeHtml(new TextEncoder().encode("価価"), "text/html")).toBe("価価");
  });

  test("UTF-8 の文字が少し壊れていても、ほかの符号で読まないこと", () => {
    const bytes = [...new TextEncoder().encode("見本食堂の見本丼"), 0xe8];
    expect(decodeHtml(new Uint8Array(bytes), "text/html")).toBe("見本食堂の見本丼\uFFFD");
  });
});

const shiftJisMihon = new Uint8Array([0x8c, 0xa9, 0x96, 0x7b]);
const eucJpMihon = new Uint8Array([0xb8, 0xab, 0xcb, 0xdc]);
