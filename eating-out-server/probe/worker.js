// 使い捨て。本物の Cloudflare から、店の公式の栄養の表を取れて、PDF を文字にできるかを確かめる。確かめたら消す
import { DurableObject } from "cloudflare:workers";
import { getDocumentProxy } from "unpdf";

const USER_AGENT = "nu-tori/0.1 (+https://nu-tori.app)";
// リポジトリもログも公開なので、店の名前と URL と結果は、非公開の R2 にだけ置く
const TARGETS_KEY = "eating-out-probe/targets.json";
const RESULTS_KEY = "eating-out-probe/results.json";

// kcal だけを公表する店もあるので、数字が1つでもある行を数える
const countNumericLines = (lines) => lines.filter((line) => /\d{2,}/.test(line)).length;

const readPdf = async (bytes) => {
  const start = bytes.findIndex(
    (_, i) => bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44,
  );
  const pdf = await getDocumentProxy(bytes.slice(start));
  const lines = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    const { items } = await page.getTextContent();
    const rows = new Map();
    for (const item of items) {
      if (!item.str?.trim()) continue;
      const y = Math.round(item.transform[5] / 3);
      rows.set(y, `${rows.get(y) ?? ""} ${item.str}`);
    }
    lines.push(...rows.values());
    page.cleanup();
  }
  return { pages: pdf.numPages, numericLines: countNumericLines(lines) };
};

// HTML は表の組み方が店ごとに違うので、行でなく小数の数を数える
const readHtml = (bytes) => ({
  decimals: (
    new TextDecoder()
      .decode(bytes)
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "")
      .match(/\d+\.\d/g) ?? []
  ).length,
});

const probe = async ({ shop, url }) => {
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(30_000),
    });
    const bytes = new Uint8Array(await response.arrayBuffer());
    const head = new TextDecoder("latin1").decode(bytes.slice(0, 1024));
    const content = !response.ok
      ? {}
      : head.includes("%PDF")
        ? { kind: "pdf", ...(await readPdf(bytes)) }
        : { kind: "html", ...readHtml(bytes) };
    return { shop, status: response.status, bytes: bytes.length, ...content };
  } catch (error) {
    return { shop, error: `${error.name}: ${error.message}`.slice(0, 120) };
  }
};

// 外食サーバーは日本の近くの Durable Object から取りに行くので、同じ場所から確かめる
export class Probe extends DurableObject {
  async run() {
    const targets = await (await this.env.BUCKET.get(TARGETS_KEY)).json();
    const results = [];
    // 大きな PDF が重なるとメモリが足りなくなるので、1店ずつ
    for (const target of targets) results.push(await probe(target));
    await this.env.BUCKET.put(RESULTS_KEY, JSON.stringify(results, null, 1));
  }
}

export default {
  async fetch(request, env) {
    if (!env.PROBE_KEY || request.headers.get("Authorization") !== `Bearer ${env.PROBE_KEY}`)
      return new Response(null, { status: 404 });
    await env.PROBE.get(env.PROBE.idFromName("probe"), { locationHint: "apac-ne" }).run();
    return new Response("済んだ");
  },
};
