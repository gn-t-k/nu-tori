import type { AppStoreScreenshot, ListingRawScreenName } from "../src/app-store-screenshots.ts";

export type ListingImages = {
  screens: Record<ListingRawScreenName, string>;
  oyakodonPhoto: string;
};

// App Store の iPhone の 6.9 インチの大きさ
export const listingScreenshotWidth = 1320;
export const listingScreenshotHeight = 2868;

// 字と画面は切れ目に掛けない。検索の結果やプロダクトページでは、1枚ずつ離れて見えるため
export const listingStripHtml = ({
  screenshots,
  images,
  siteCss,
  fontCss,
}: {
  screenshots: readonly AppStoreScreenshot[];
  images: ListingImages;
  siteCss: string;
  fontCss: string;
}): string =>
  [
    "<!doctype html>",
    `<style>${fontCss}${siteCss}${stripCss(screenshots.length)}</style>`,
    flowLines(),
    ...screenshots.map(
      (screenshot, index) =>
        `<section style="left: ${index * listingScreenshotWidth}px"><h1 lang="ja">${headlineHtml(screenshot)}</h1>${scenes[screenshot.scene](images)}</section>`,
    ),
  ].join("");

const stripCss = (count: number) => `
  html, body { margin: 0; width: ${count * listingScreenshotWidth}px; height: ${listingScreenshotHeight}px; overflow: hidden; }
  body { position: relative; background: color-mix(in srgb, var(--primary) 15%, #fff); color: #1c1c1e; font-family: "Listing", "Hiragino Sans", sans-serif; }
  section { position: absolute; top: 0; width: ${listingScreenshotWidth}px; height: ${listingScreenshotHeight}px; overflow: hidden; }
  section > *, .lines, .icon { position: absolute; }
  h1 { left: 80px; right: 80px; top: 170px; margin: 0; font-weight: 900; line-height: 1.3; text-align: center; word-break: auto-phrase; text-wrap: balance; }
  h1 span { color: var(--primary); white-space: nowrap; }
  .meal-time { position: absolute; background: #dcdafd; color: #7c7b8d; font-family: "MealTime", sans-serif; font-weight: 400; }
  .lines { left: 0; top: 0; }
  h2 { left: 100px; top: 760px; margin: 0; font-size: 72px; font-weight: 700; line-height: 1.3; color: var(--primary); }
  .source { left: 100px; width: 1150px; height: 260px; }
  .source .icon { left: 0; top: 10px; width: 240px; stroke: var(--primary); }
  .source p { position: absolute; left: 310px; margin: 0; white-space: nowrap; }
  .source .name { top: 20px; font-size: 90px; font-weight: 900; line-height: 1.3; }
  .source .role { top: 140px; font-size: 62px; font-weight: 700; line-height: 1.5; color: #55555c; }
`;

type Box = { x: number; y: number; width: number; height: number };

const cutScreen = (
  image: string,
  from: Box,
  to: { left: number; top: number; width: number; radius: number },
  mealTime?: { x: number; y: number; text: string },
) => {
  const scale = to.width / from.width;
  return `<div style="left: ${to.left}px; top: ${to.top}px; width: ${to.width}px; height: ${from.height * scale}px; border-radius: ${to.radius}px; box-shadow: 0 30px 80px #0003; background: url(${image}) ${-from.x * scale}px ${-from.y * scale}px / ${listingScreenshotWidth * scale}px no-repeat">${mealTime === undefined ? "" : mealTimeHtml(mealTime, from, scale)}</div>`;
};

const mealTimeHtml = (
  { x, y, text }: { x: number; y: number; text: string },
  from: Box,
  scale: number,
) =>
  `<span class="meal-time" style="left: ${(x - from.x) * scale}px; top: ${(y - from.y) * scale}px; width: ${130 * scale}px; font-size: ${37 * scale}px; line-height: ${42 * scale}px">${text}</span>`;

const cutDish = (
  image: string,
  dish: { centerX: number; centerY: number; radiusX: number; radiusY: number },
  to: { centerX: number; centerY: number; width: number },
) => {
  const scale = to.width / (dish.radiusX * 2);
  const height = dish.radiusY * 2 * scale;
  return `<div style="left: ${to.centerX - to.width / 2}px; top: ${to.centerY - height / 2}px; width: ${to.width}px; height: ${height}px; border-radius: 50%; box-shadow: 0 40px 90px #0004; background: url(${image}) ${-(dish.centerX - dish.radiusX) * scale}px ${-(dish.centerY - dish.radiusY) * scale}px / ${photoWidth * scale}px no-repeat"></div>`;
};

const photoWidth = 800;
const oyakodonBowl = { centerX: 400, centerY: 278, radiusX: 392, radiusY: 214 };

const photoMealCard = { x: 322, y: 1364, width: 950, height: 938 };
const photoMealTime = { x: 371, y: 2171 };

const ochazukeTime = { x: 291, y: 2038, text: "7:30" };

const scenes: Record<AppStoreScreenshot["scene"], (images: ListingImages) => string> = {
  "rough-records": ({ screens }) =>
    [
      cutScreen(
        screens["photo-estimated"],
        photoMealCard,
        { left: 70, top: 700, width: 520, radius: 42 },
        { ...photoMealTime, text: "12:30" },
      ),
      cutScreen(
        screens["nutrition-label"],
        photoMealCard,
        { left: 610, top: 1036, width: 640, radius: 50 },
        { ...photoMealTime, text: "15:30" },
      ),
      cutScreen(
        screens["text-meal"],
        { x: 242, y: 1798, width: 1030, height: 358 },
        { left: 70, top: 1722, width: 880, radius: 52 },
        ochazukeTime,
      ),
      cutScreen(
        screens["step-weigh"],
        { x: 276, y: 1858, width: 768, height: 223 },
        { left: 450, top: 2064, width: 800, radius: 56 },
      ),
      cutScreen(
        screens["usual-dishes"],
        { x: 0, y: 1282, width: 1320, height: 444 },
        { left: 70, top: 2340, width: 1180, radius: 56 },
      ),
    ].join(""),
  sources: ({ screens }) =>
    [
      "<h2>AI が材料と量を見積もる</h2>",
      cutScreen(
        screens.dish,
        { x: 60, y: 946, width: 1200, height: 462 },
        { left: 70, top: 890, width: 1180, radius: 72 },
      ),
      cutScreen(
        screens["amount-question"],
        { x: 322, y: 1748, width: 950, height: 394 },
        { left: 70, top: 1430, width: 1180, radius: 72 },
      ),
      ...nutritionSources.map(
        ({ icon, name, role }, index) =>
          `<div class="source" style="top: ${2030 + index * 330}px"><svg class="icon" viewBox="0 0 100 100" fill="none" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${icon}</svg><p class="name">${name}</p><p class="role">${role}</p></div>`,
      ),
    ].join(""),
  "today-left": ({ screens }) =>
    cutScreen(
      screens["photo-estimated"],
      { x: 0, y: 1130, width: 1320, height: 1720 },
      { left: 90, top: 900, width: 1140, radius: 72 },
    ),
  "tailored-guide": ({ screens }) =>
    [
      "<h2>体重の傾向</h2>",
      cutScreen(
        screens["weight-trend"],
        { x: 60, y: 847, width: 1200, height: 736 },
        { left: 70, top: 890, width: 1180, radius: 72 },
      ),
      downArrow(1650),
      cutScreen(
        screens["step-guide"],
        { x: 48, y: 1748, width: 1224, height: 559 },
        { left: 70, top: 1840, width: 1180, radius: 56 },
      ),
    ].join(""),
  "personal-notes": ({ screens }) =>
    [
      cutScreen(
        screens["personal-note-remembered"],
        { x: 0, y: 770, width: 1320, height: 570 },
        { left: 70, top: 780, width: 1180, radius: 56 },
      ),
      downArrow(1370),
      cutScreen(
        screens["personal-notes"],
        { x: 0, y: 230, width: 1320, height: 1035 },
        { left: 70, top: 1610, width: 1180, radius: 56 },
      ),
    ].join(""),
  feedback: ({ screens, oyakodonPhoto }) =>
    [
      cutDish(oyakodonPhoto, oyakodonBowl, { centerX: 660, centerY: 1260, width: 1120 }),
      cutScreen(
        screens["meal-feedback"],
        { x: 322, y: 1582, width: 950, height: 252 },
        { left: 170, top: 1510, width: 980, radius: 48 },
      ),
      cutScreen(
        screens["meal-feedback"],
        { x: 0, y: 1876, width: 1240, height: 330 },
        { left: 70, top: 1890, width: 1180, radius: 56 },
      ),
    ].join(""),
  "written-meal": ({ screens }) =>
    [
      cutScreen(
        screens["text-meal"],
        { x: 242, y: 1798, width: 1030, height: 512 },
        { left: 70, top: 860, width: 1180, radius: 56 },
        ochazukeTime,
      ),
      cutScreen(
        screens["meal-correction"],
        { x: 0, y: 670, width: 1320, height: 700 },
        { left: 70, top: 1600, width: 1180, radius: 56 },
      ),
    ].join(""),
  goal: ({ screens }) =>
    cutScreen(
      screens["weekly-review"],
      { x: 0, y: 372, width: 1320, height: 1330 },
      { left: 60, top: 960, width: 1200, radius: 72 },
    ),
};

const downArrow = (top: number) =>
  `<svg style="left: 600px; top: ${top}px; width: 120px" viewBox="0 0 100 130" fill="none" stroke="var(--primary)" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"><path d="M50 10v104M14 80l36 36 36-36"/></svg>`;

const nutritionSources = [
  {
    icon: '<path d="M18 12h52a10 10 0 0 1 10 10v66H28a10 10 0 0 1-10-10zM32 32h34M32 48h34M32 64h20"/>',
    name: "日本食品標準成分表",
    role: "材料ごとに栄養を引く",
  },
  {
    icon: '<rect x="16" y="10" width="68" height="80" rx="8"/><path d="M28 28h44M28 44h20M62 44h10M28 58h20M62 58h10M28 72h20M62 72h10"/>',
    name: "栄養成分表示",
    role: "パッケージの数字を読む",
  },
];

const flowLines = () => {
  const end = 2 * listingScreenshotWidth + 160;
  const settledAt = 1700;
  const startY = 1540;
  const endY = 1102;
  const polygons = ["--protein", "--fat", "--carbohydrate"].map((color, order) => {
    const upper: string[] = [];
    const lower: string[] = [];
    for (let x = 0; x <= end; x += 20) {
      const rough = Math.max(0, 1 - x / settledAt);
      const halfWidth = 26 + 50 * rough ** 0.7;
      const y =
        startY +
        (endY - startY) * Math.min(1, x / settledAt) ** 1.3 +
        (order - 1) * (2 * halfWidth - 1) +
        Math.sin(x / 200 + order * 2.73) * 520 * rough ** 1.2;
      upper.push(`${x},${Math.round(y - halfWidth)}`);
      lower.unshift(`${x},${Math.round(y + halfWidth)}`);
    }
    return `<polygon points="${[...upper, ...lower].join(" ")}" fill="var(${color})"/>`;
  });
  return `<svg class="lines" width="${end}" height="${listingScreenshotHeight}">${polygons.join("")}</svg>`;
};

const headlineHtml = ({ headline, emphasis }: AppStoreScreenshot) => {
  const at = headline.text.indexOf(emphasis);
  if (emphasis === "" || at === -1) {
    throw new Error(`見出しに要の語が無い: 「${emphasis}」（${headline.text}）`);
  }
  return [
    escapeHtml(headline.text.slice(0, at)),
    `<span>${escapeHtml(emphasis)}</span>`,
    escapeHtml(headline.text.slice(at + emphasis.length)),
  ].join("");
};

const escapeHtml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
