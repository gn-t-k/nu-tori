import { describe, expect, test } from "vitest";
import { readHtmlOutline } from "./index";

describe("HTML の題とリンクの読み方", () => {
  test("a と iframe と大きな画像を、https の URL に直して返すこと", () => {
    expect(
      readHtmlOutline(
        `<title> 見本の
          一覧 </title>
        <a href="b?x=1#top">見本<b>丼</b></a><a href="/c.pdf"><img alt="栄養の表" src="/icon.png" width="40"></a>
        <iframe src="//files.group.example/frame" title="埋め込み"></iframe>
        <img src="table.png" alt="表の画像"><img src="wide.png" width="800"><img src="small.png" width="120">
        <a href="mailto:a@group.example">mail</a><a>先なし</a>`,
        "https://group.example/a/",
      ),
    ).toEqual({
      title: "見本の 一覧",
      links: [
        { text: "見本丼", url: "https://group.example/a/b?x=1" },
        { text: "栄養の表", url: "https://group.example/c.pdf" },
        { text: "埋め込み", url: "https://files.group.example/frame" },
        { text: "画像 表の画像", url: "https://group.example/a/table.png" },
        { text: "画像", url: "https://group.example/a/wide.png" },
      ],
    });
  });

  test("base を起点にし、同じ URL は、文字のあるリンクの文字で1つにすること", () => {
    expect(
      readHtmlOutline(
        `<base href="/menu/"><a href="a"></a><a href="a#1">見本丼</a><a href="a">詳しく</a>`,
        "https://group.example/",
      ),
    ).toEqual({ title: "", links: [{ text: "見本丼", url: "https://group.example/menu/a" }] });
  });

  test("http のリンクは、https の URL に直して返すこと", () => {
    expect(readLinks('<a href="http://group.example/a.pdf">見本の表</a>')).toEqual([
      { text: "見本の表", url: "https://group.example/a.pdf" },
    ]);
  });

  test("area と object と embed の先も返すこと", () => {
    expect(
      readLinks(
        `<map><area href="/map" alt="地図の表"></map>
        <object data="/object.svg" title="埋め込みの表"></object><embed src="/embed.svg" title="貼った表">`,
      ),
    ).toEqual([
      { text: "地図の表", url: "https://group.example/map" },
      { text: "埋め込みの表", url: "https://group.example/object.svg" },
      { text: "貼った表", url: "https://group.example/embed.svg" },
    ]);
  });

  test("ボタンや javascript: や data- の属性に書かれた PDF は、その要素の文字を付けて返すこと", () => {
    expect(
      readLinks(
        `<button onclick="window.open('/click.pdf?v=2', '_blank')">押す<b>表</b></button>
        <a href="javascript:show(&quot;/files/栄養 表(1).pdf&quot;)">開く表</a>
        <div data-pdf="//files.group.example/data.PDF">持つ表</div>
        <select><option value="./option.pdf">選ぶ表</option></select>
        <iframe src="/viewer.html?file=%2Fviewed.pdf" title="見る道具"></iframe>`,
      ),
    ).toEqual([
      { text: "見る道具", url: "https://group.example/viewer.html?file=%2Fviewed.pdf" },
      { text: "押す表", url: "https://group.example/click.pdf?v=2" },
      {
        text: "開く表",
        url: `https://group.example/files/${encodeURIComponent("栄養")}%20${encodeURIComponent("表")}(1).pdf`,
      },
      { text: "持つ表", url: "https://files.group.example/data.PDF" },
      { text: "選ぶ表", url: "https://group.example/option.pdf" },
      { text: "見る道具", url: "https://group.example/viewed.pdf" },
    ]);
  });

  test("スクリプトの中の PDF は、JSON の書き方で書かれていても返すこと", () => {
    expect(
      readLinks(
        String.raw`<script>const table = "/a.pdf"; const other = 'http://group.example/b.pdf';</script>
        <script type="application/json">{"url":"https:\/\/files.group.example\/c.pdf","next":"\u002Fd.pdf","nested":"{\"url\":\"\/e.pdf\"}"}</script>`,
      ).map(({ url }) => url),
    ).toEqual([
      "https://group.example/a.pdf",
      "https://group.example/b.pdf",
      "https://files.group.example/c.pdf",
      "https://group.example/d.pdf",
      "https://group.example/e.pdf",
    ]);
  });

  test("/ で始まらない URL も、クエリや空白や = で切らずに返すこと", () => {
    expect(
      readLinks(
        `<button onclick="open('files/a.pdf?ver=2026')">押す表</button>
        <a href="files/b.pdf?v=1">版の付いた表</a><a href="files/c 12.pdf">空白の表</a>
        <a href="files/menu=1.pdf">記号の表</a><a href="mailto:a@group.example?subject=d.pdf">mail</a>
        <script>const url = "https%3A%2F%2Ffiles.group.example%2Fe.pdf";</script>`,
      ),
    ).toEqual([
      { text: "版の付いた表", url: "https://group.example/files/b.pdf?v=1" },
      { text: "空白の表", url: "https://group.example/files/c%2012.pdf" },
      { text: "記号の表", url: "https://group.example/files/menu=1.pdf" },
      { text: "押す表", url: "https://group.example/files/a.pdf?ver=2026" },
      { text: "", url: "https://files.group.example/e.pdf" },
    ]);
  });

  test("本文の PDF は、https から書かれたものだけを返すこと", () => {
    expect(
      readLinks(
        "<p>表は https://group.example/a.pdf にある（menu.pdf）。前の表（https://group.example/b.pdf）</p>",
      ),
    ).toEqual([
      { text: "", url: "https://group.example/a.pdf" },
      { text: "", url: "https://group.example/b.pdf" },
    ]);
  });

  test("コメントの中の PDF と、PDF の名前や書きかけの URL は、リンクにしないこと", () => {
    expect(
      readLinks(
        `<!-- <a href="/old.pdf">前の表</a> --><img src="/icon.png" width="40" alt="表.pdf">
        <a href="/get?id=1" title="表.pdf" download="表.pdf">表</a>
        <script>const url = "/files/" + name + ".pdf"; const other = \`/files/\${name}.pdf\`;</script>`,
      ),
    ).toEqual([{ text: "表", url: "https://group.example/get?id=1" }]);
  });
});

const readLinks = (html: string) => readHtmlOutline(html, "https://group.example/").links;
