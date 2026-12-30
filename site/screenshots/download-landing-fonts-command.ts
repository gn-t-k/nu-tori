import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// LP の字。読む人の IP アドレスを Google に渡さないよう自分のオリジンから配り、LP に出る字だけに絞って軽くする。LINE Seed JP は SIL OFL 1.1
const siteDirectory = path.join(import.meta.dirname, "..");
const fontDirectory = path.join(siteDirectory, "public", "landing-a");

const weights = [400, 700, 800];

// Google Fonts は、woff2 を読めるブラウザの User-Agent にだけ woff2 を返す
const woff2BrowserUserAgent =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

const listCharacters = async (): Promise<string> => {
  const page = await readFile(path.join(siteDirectory, "dist/_lp/a/index.html"), "utf8");
  const alwaysIncluded = [
    ...characterRange(0x20, 0x7e),
    ...characterRange(0x3041, 0x3093),
    ...characterRange(0x30a1, 0x30fc),
  ];
  return [...new Set([...alwaysIncluded, ...Array.from(page)])]
    .filter((character) => character >= " ")
    .toSorted()
    .join("");
};

const characterRange = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, index) => String.fromCodePoint(first + index));

const fetchOk = async (url: string, init?: RequestInit): Promise<Response> => {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`LP の字を落とせない: ${response.status}`);
  return response;
};

const downloadWeight = async (weight: number, characters: string) => {
  const url = new URL("https://fonts.googleapis.com/css2");
  url.searchParams.set("family", `LINE Seed JP:wght@${weight}`);
  url.searchParams.set("text", characters);
  const css = await (
    await fetchOk(url.href, { headers: { "User-Agent": woff2BrowserUserAgent } })
  ).text();
  const fontUrl = /url\((?<fontUrl>[^)]+)\) format\('woff2'\)/u.exec(css)?.groups?.["fontUrl"];
  if (fontUrl === undefined) throw new Error("LP の字の CSS に woff2 が無い");
  const font = await (await fetchOk(fontUrl)).arrayBuffer();
  await writeFile(path.join(fontDirectory, `line-seed-jp-${weight}.woff2`), Buffer.from(font));
};

const characters = await listCharacters();
await Promise.all(weights.map((weight) => downloadWeight(weight, characters)));
