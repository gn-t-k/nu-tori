// 使い方: node board.cjs <shots.cjs の出力フォルダ>
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");
const d = process.argv[2];
const boards = {
  "fix-nutrition": [["A 料理の数字をまとめて入れる（おすすめ）", [["a1", "「栄養を数字で入れる」を押す"], ["a2", "お店や袋の数字を入れる"], ["a3", "料理がその数字になる"]]], ["B 材料を1つずつ開いて直す", [["b1", "材料を押す"], ["b2", "その材料の数字を直す"], ["b3", "合計が変わる"]]]],
  "add-ingredient": [["材料を足す（A・B で同じ）", [["c1", "名前を入れる。量は空でもよい"], ["c2", "推定を待つ"], ["c3", "合計に入る"], ["c4", "数字が分かるなら自分で入れる"]]]],
};
(async () => {
  const b = await chromium.launch();
  for (const [name, rows] of Object.entries(boards)) {
    const p = await b.newPage({ viewport: { width: rows[0][1].length * 324 + 36, height: 600 }, deviceScaleFactor: 2 });
    const img = (f) => `data:image/png;base64,${readFileSync(`${d}/${f}.png`).toString("base64")}`;
    await p.setContent(`<link rel=stylesheet href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700&display=swap"><style>body{margin:0;padding:24px;background:#dedcf6;font:16px "Noto Sans JP"}h2{font-size:24px;margin:0 0 12px}section{display:flex;gap:24px;margin-bottom:28px}section:last-child{margin:0}figure{margin:0;width:300px}img{width:300px;display:block}figcaption{margin-bottom:8px}</style>` + rows.map(([t, s]) => `<h2>${t}</h2><section>${s.map(([f, c]) => `<figure><figcaption>${c}</figcaption><img src="${img(f)}"></figure>`).join("")}</section>`).join(""), { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `${d}/${name}.png`, fullPage: true });
  }
  await b.close();
})();
