import { describe, expect, test } from "vitest";
import type { MenuRow, NonEmpty } from "../menu-row";
import { checkTable, createRow, lineOf } from "./testing/check-table";

describe("品名をどの高さにそろえたかが、書かれていない表", () => {
  test("続けて読むと別の品名になる品名が並んでも、その品名がほかの行にあれば、つながないこと", () => {
    expect(
      listAccepted(["見出し", "チーズ見本丼 並", " 大", "チーズ 並", "見本丼 並", " 大"]),
    ).toEqual(["チーズ見本丼 並", "チーズ見本丼 大", "チーズ 並", "見本丼 並", "見本丼 大"]);
  });

  test("2つの品名とも、折り返した1つの品名とも読めるときは、品名の無い行を受けないこと", () => {
    expect(
      listAccepted(
        ["見出し", "チーズ 並", "見本丼 中", " 並", "見本汁 小"],
        ["見出し", "チーズ見本丼 大"],
      ),
    ).toEqual(["チーズ 並", "見本丼 中", "見本汁 小", "チーズ見本丼 大"]);
  });

  test("どのページも下にそろえたとだけ読めるときは、下の品名の行として受けること", () => {
    expect(
      listAccepted(
        ["見出し", " 小", " 中", "見本丼 大", " 小", " 中", "見本汁 大"],
        [" 小", " 中", "見本そば 大"],
      ),
    ).toEqual([
      "見本丼 小",
      "見本丼 中",
      "見本丼 大",
      "見本汁 小",
      "見本汁 中",
      "見本汁 大",
      "見本そば 小",
      "見本そば 中",
      "見本そば 大",
    ]);
  });

  test("注記を除いた品名が中央にも読めるときは、注記の行を受けないこと", () => {
    expect(
      listAccepted([
        "見出し",
        "温玉見本うどん 特",
        " 小",
        " 並",
        "ハーフ 中",
        "※ご飯の量 特",
        " 超特",
      ]),
    ).toEqual(["温玉見本うどん 特", "ハーフ 中"]);
  });

  test("上にそろえた品名の下に注記のある行があるときは、その行から先を受けないこと", () => {
    expect(
      listAccepted(["見出し", "見本丼 小", "※温玉のせ 中", " 大", "見本汁 小", " 中"]),
    ).toEqual(["見本丼 小", "見本汁 小", "見本汁 中"]);
  });

  test("品名が中央のすぐ上の行にも読めるときは、上の品の行としないこと", () => {
    expect(listAccepted(["見出し", "ハーフ 特", " 並", "見本カレー 中", " 特", " 超特"])).toEqual([
      "ハーフ 特",
      "見本カレー 中",
      "見本カレー 特",
      "見本カレー 超特",
    ]);
  });

  test("品名が中央のすぐ下の行にも読めるときは、下の品の行としないこと", () => {
    expect(listAccepted(["見出し", " 超特", " 小", "見本丼 並", " 特", "チーズ 小"])).toEqual([
      "見本丼 超特",
      "見本丼 小",
      "見本丼 並",
      "チーズ 小",
    ]);
  });

  test("品名が中央のすぐ下の行にしか読めないときは、上下の行を受けること", () => {
    expect(listAccepted(["見出し", " 並", " 大", "見本カレー 特", " 中"])).toEqual([
      "見本カレー 並",
      "見本カレー 大",
      "見本カレー 特",
      "見本カレー 中",
    ]);
  });

  test("ページの初めの行が、前のページの中央の品名の行かもしれないときは、受けないこと", () => {
    expect(
      listAccepted(
        ["見出し", " 小", " 並", "ハーフ 超特"],
        ["見出し", " 中", "チーズ見本丼 特", "見本汁 並"],
      ),
    ).toEqual(["ハーフ 小", "ハーフ 並", "ハーフ 超特", "チーズ見本丼 特", "見本汁 並"]);
  });

  test("ページの終わりの品名の行が、次のページへ続くかもしれないときは、間の行を受けないこと", () => {
    expect(
      listAccepted(
        ["見出し", " 小", "見本定食 並", " 中", "見本汁 特", " 特"],
        ["チーズ 超特", " 中"],
      ),
    ).toEqual(["見本定食 小", "見本定食 並", "見本汁 特", "チーズ 超特", "チーズ 中"]);
  });

  test("ページの終わりの行が、次のページの下にそろえた品名の行かもしれないときは、受けないこと", () => {
    expect(
      listAccepted(
        ["見出し", " 中", " 小", "見本そば 並", "見本カレー 特", " 並", " 大"],
        ["サラダ 中"],
      ),
    ).toEqual(["見本そば 中", "見本そば 小", "見本そば 並", "見本カレー 特", "サラダ 中"]);
  });

  test("ページの初めの行が、前のページの上にそろえた品名の行かもしれないときは、受けないこと", () => {
    expect(listAccepted(["見出し", "見本うどん 大"], [" 超特", "見本丼 特", "チーズ 小"])).toEqual([
      "見本うどん 大",
      "見本丼 特",
      "チーズ 小",
    ]);
  });

  test("ページの終わりの行が、次のページの中央の品名の行かもしれないときは、受けないこと", () => {
    expect(
      listAccepted(
        ["見出し", "見本汁 大", " 小", " 中"],
        ["見本カレー 超特", " 中", " 大", "ハーフ 超特"],
      ),
    ).toEqual(["見本汁 大", "見本カレー 超特", "ハーフ 超特"]);
  });

  describe("大きさの並びから、品の境目が分かる表", () => {
    test("品名がどの高さにあっても、小さい順に続く大きさの行を、その品の行として受けること", () => {
      const rows = ["見本丼 小盛", "見本丼 並盛", "見本丼 大盛", "見本そば 小盛", "見本そば 並盛"];
      const tables = [
        ["見出し", "見本丼 小盛", " 並盛", " 大盛", "見本そば 小盛", " 並盛"],
        ["見出し", " 小盛", " 並盛", "見本丼 大盛", " 小盛", "見本そば 並盛"],
        ["見出し", " 小盛", "見本丼", " 並盛", " 大盛", " 小盛", "見本そば", " 並盛"],
      ];
      expect(tables.map((table) => listAccepted(table))).toEqual(tables.map(() => rows));
    });

    test("続きと読めない大きさの行を、上の品の行としないこと", () => {
      expect(
        [
          ["見出し", "見本丼 小", " 中", " 中", "見本そば 大"],
          ["見出し", "見本丼 小", " 中", " 小", "見本そば 中"],
        ].map((table) => listAccepted(table)),
      ).toEqual([
        ["見本丼 小", "見本丼 中", "見本そば 中", "見本そば 大"],
        ["見本丼 小", "見本丼 中", "見本そば 小", "見本そば 中"],
      ]);
    });

    test("並び順の分からない大きさか、大きさの順でも決まらない行を、どの品の行ともしないこと", () => {
      expect(
        [
          ["見出し", "見本丼 小", " 特製", "見本そば 大"],
          ["見出し", "見本丼 小", " 中", "見本そば 大"],
          ["見出し", " 小", "見本丼", " 中", "見本茶 ", " 小", "見本そば", " 中"],
        ].map((table) => listAccepted(table)),
      ).toEqual([
        ["見本丼 小", "見本そば 大"],
        ["見本丼 小", "見本そば 大"],
        ["見本丼 小", "見本丼 中", "見本そば 小", "見本そば 中"],
      ]);
    });

    test("大きさが1つの品が間にあっても、境目の決まる行は受け、その品の行を取り違えないこと", () => {
      expect(
        listAccepted(["見出し", "見本丼 小", " 中", "見本茶 小", "見本そば 小", " 中"]),
      ).toEqual(["見本丼 小", "見本丼 中", "見本茶 小", "見本そば 小", "見本そば 中"]);
    });

    test("大きい順に並ぶ表を、小さい順の表と読み違えないこと", () => {
      expect(
        [
          ["見出し", "見本丼 大", " 並", " 小", "見本そば 大", " 並", " 小"],
          ["見出し", " 大", "見本丼", " 並", " 小", " 大", "見本そば", " 並", " 小"],
        ].map((table) => listAccepted(table)),
      ).toEqual([
        ["見本丼 大", "見本丼 並", "見本丼 小", "見本そば 大", "見本そば 並", "見本そば 小"],
        [],
      ]);
    });

    test("書き出していない品名だけの行を欄の名前と読み違えて、その品の行を隣の品の行としないこと", () => {
      expect(
        [
          ["見出し", "見本丼 並", " 小", "書き漏らし", " 大", " 特", " 小", "見本汁", " 中"],
          ["見出し", " 中", "見本丼 小", " 大", "書き漏らし", " 特"],
        ].map((table) => listAccepted(table)),
      ).toEqual([
        ["見本丼 並", "見本汁 小", "見本汁 中"],
        ["見本丼 中", "見本丼 小"],
      ]);
    });

    test("書き漏らした品名の下に行が1つだけあるとき、その行を次の品の行としないこと", () => {
      expect(
        listAccepted([
          "見出し",
          "見本うどん",
          " 並",
          " 大",
          "書き漏らし",
          " 小",
          "見本丼",
          " 並",
          " 大",
          " 特",
        ]),
      ).not.toContain("見本丼 小");
    });

    test("品名だけの行の下に大きさが並ぶ表で、書き漏らした品の行を隣の品の行としないこと", () => {
      expect(
        listAccepted([
          "見出し",
          "見本丼",
          " 並",
          " 大",
          "書き漏らし",
          " セット",
          "見本カレー",
          " 並",
          " 大",
          " 特",
        ]),
      ).not.toContain("見本カレー セット");
      expect(
        listAccepted(["見出し", "見本丼", " 小", "見本サラダ", " 並", " 中盛", " 大"]),
      ).not.toContain("見本サラダ 小");
    });
  });
});

const listAccepted = (...pages: NonEmpty<readonly string[]>): string[] => {
  const lines = pages.flatMap((texts, page) =>
    texts.map((text, index) => {
      const [name = "", size] = text.split(" ");
      return { page, index, name, size, kcal: 1000 * (page + 1) + 10 * index };
    }),
  );
  const source = pages.map((_, page) => ({
    cells: lines
      .filter((line) => line.page === page)
      .flatMap(({ index, name, size, kcal }) => {
        if (name === "見出し") return lineOf(["品名", "大きさ", "熱量"], index);
        return lineOf(size === undefined ? [name] : [name, size, String(kcal)], index);
      }),
  }));
  const written = lines.filter(({ size }) => size !== undefined);
  const names = [...new Set(lines.map(({ name }) => name))].filter((name) =>
    /^(?!見出し|※|書き漏らし)./u.test(name),
  );
  return written.flatMap((line) =>
    names
      .map((name) => ({ name, size: line.size || null }))
      .filter((key) => {
        const others = written
          .filter((other) => other !== line)
          .map((other) =>
            names.includes(other.name) ? other : { ...other, name: `別${other.kcal}` },
          )
          .filter((other) => other.name !== key.name || other.size !== key.size);
        const rows: NonEmpty<MenuRow> = [
          createRow({ ...key, kcal: line.kcal }),
          ...others.map(({ name, size, kcal }) => createRow({ name, size: size || null, kcal })),
          ...names.map((name) => createRow({ name })),
        ];
        return !checkTable(source, rows).rejectedRows.some(
          (row) => row.name === key.name && row.size === key.size,
        );
      })
      .map(({ name, size }) => `${name} ${size}`),
  );
};
