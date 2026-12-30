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
        <a href="http://group.example/">http</a><a href="mailto:a@group.example">mail</a><a>先なし</a>`,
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
});
