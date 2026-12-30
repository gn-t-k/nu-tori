import type { AppStoreScreenshot, ListingRawScreenName } from "../src/app-store-screenshots.ts";

export type ListingImages = {
  screens: Record<ListingRawScreenName, string>;
  curryPhoto: string;
  granolaBarPhoto: string;
};

// App Store の iPhone の 6.9 インチの大きさ
export const listingScreenshotWidth = 1320;
export const listingScreenshotHeight = 2868;

// 字と画面は切れ目に掛けない。検索の結果やプロダクトページでは、1枚ずつ離れて見えるため
export const listingStripHtml = ({
  screenshots,
  images,
  fontCss,
}: {
  screenshots: readonly AppStoreScreenshot[];
  images: ListingImages;
  fontCss: string;
}): string =>
  [
    "<!doctype html>",
    `<style>${fontCss}${stripCss(screenshots.length)}</style>`,
    ...screenshots.map(({ headline, caption, scene }, index) => {
      const { ground, gull, content } = scenes[scene];
      return `<section class="${ground}" style="left: ${index * listingScreenshotWidth}px">${gull === undefined ? "" : gullHtml(gull(index))}<header lang="ja"><h1>${escapeHtml(headline.text)}</h1><p class="caption">${escapeHtml(caption.text)}</p></header>${content(images)}</section>`;
    }),
  ].join("");

const stripCss = (count: number) => `
  html, body { margin: 0; width: ${count * listingScreenshotWidth}px; height: ${listingScreenshotHeight}px; overflow: hidden; }
  body { position: relative; font-family: "Listing", "Hiragino Sans", sans-serif; }
  section { position: absolute; top: 0; width: ${listingScreenshotWidth}px; height: ${listingScreenshotHeight}px; overflow: hidden; color: #17132e; }
  .vivid { background: #5a4ef0; color: #fff; }
  .tinted { background: #e4e1ff; }
  .plain { background: #f3f2f8; }
  header { position: absolute; left: 78px; top: 160px; }
  h1 { width: max-content; margin: 0; font-weight: 800; line-height: 1.22; letter-spacing: -0.01em; white-space: pre; }
  .caption { width: max-content; margin: 24px 0 0; font-weight: 700; line-height: 1.4; }
  h2 { position: absolute; left: 80px; margin: 0; font-size: 76px; font-weight: 800; line-height: 1.3; }
  .tinted .caption, .plain .caption, .source .role { color: #4a4566; }
  .tinted h2, .plain h2 { color: #5a4ef0; }
  .cut, .arrow, .gull { position: absolute; }
  .framed { box-shadow: 0 30px 80px #0003; }
  .vivid .framed { box-shadow: 0 0 0 5px #ffffff59, 0 30px 80px #0004; }
  .meal-time { position: absolute; background: #dcdafd; color: #7c7b8d; font-family: "MealTime", sans-serif; font-weight: 400; }
  .source { position: absolute; left: 90px; }
  .source svg { position: absolute; left: 0; top: 8px; width: 190px; stroke: #5a4ef0; }
  .source p { position: absolute; left: 260px; margin: 0; white-space: nowrap; }
  .source .name { top: 0; font-size: 94px; font-weight: 800; }
  .source .role { top: 130px; font-size: 62px; font-weight: 700; }
`;

type Box = { x: number; y: number; width: number; height: number };
type MealTime = { x: number; y: number; text: string };
type Placement = { left: number; top: number; width: number; radius: number };

const cutScreen = (image: string, from: Box, to: Placement, mealTime?: MealTime) =>
  cut(image, from, { ...to, className: "cut framed" }, mealTime);

const cutPart = (image: string, from: Box, to: Omit<Placement, "radius">) =>
  cut(image, from, { ...to, radius: 0, className: "cut" });

const cut = (
  image: string,
  from: Box,
  to: Placement & { className: string },
  mealTime?: MealTime,
) => {
  const scale = to.width / from.width;
  return `<div class="${to.className}" style="left: ${to.left}px; top: ${to.top}px; width: ${to.width}px; height: ${from.height * scale}px; border-radius: ${to.radius}px; background: url(${image}) ${-from.x * scale}px ${-from.y * scale}px / ${listingScreenshotWidth * scale}px no-repeat">${mealTime === undefined ? "" : mealTimeHtml(mealTime, from, scale)}</div>`;
};

const mealTimeHtml = ({ x, y, text }: MealTime, from: Box, scale: number) =>
  `<span class="meal-time" style="left: ${(x - from.x) * scale}px; top: ${(y - from.y) * scale}px; width: ${130 * scale}px; font-size: ${37 * scale}px; line-height: ${52 * scale}px">${text}</span>`;

const photo = (image: string, { left, position }: { left: number; position: string }) =>
  `<img class="cut framed" src="${image}" alt="" style="left: ${left}px; top: 920px; width: 580px; height: 470px; border-radius: 60px; object-fit: cover; object-position: ${position}">`;

const label = (text: string, top: number) => `<h2 style="top: ${top}px">${text}</h2>`;

const downArrow = (top: number) =>
  `<svg class="arrow" style="left: 600px; top: ${top}px; width: 120px" viewBox="0 0 100 130" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"><path d="M50 10v104M14 80l36 36 36-36"/></svg>`;

const composerToday = { x: 0, y: 2290, width: 1320, height: 400 };

type Gull = { left: number; top: number; width: number; opacity: number };

type Scene = {
  ground: "vivid" | "tinted" | "plain";
  gull?: (index: number) => Gull;
  content: (images: ListingImages) => string;
};

const gullAcrossFirstThree = (index: number): Gull => ({
  left: -100 - index * listingScreenshotWidth,
  top: 380,
  width: 3 * listingScreenshotWidth + 300,
  opacity: 0.13,
});

const scenes: Record<AppStoreScreenshot["scene"], Scene> = {
  "start-recording": {
    ground: "vivid",
    gull: gullAcrossFirstThree,
    content: ({ screens }) =>
      [
        cutScreen(
          screens["photo-estimated"],
          { x: 322, y: 1322, width: 950, height: 962 },
          { left: 70, top: 850, width: 1180, radius: 80 },
          { x: 371, y: 2136, text: "12:30" },
        ),
        cutScreen(screens["photo-estimated"], composerToday, {
          left: 70,
          top: 2130,
          width: 1180,
          radius: 70,
        }),
      ].join(""),
  },
  "three-ways": {
    ground: "vivid",
    gull: gullAcrossFirstThree,
    content: ({ screens, curryPhoto, granolaBarPhoto }) =>
      [
        label("撮る", 800),
        photo(curryPhoto, { left: 70, position: "50% 45%" }),
        photo(granolaBarPhoto, { left: 670, position: "25% 60%" }),
        label("選ぶ", 1450),
        cutScreen(
          screens["usual-dish-chosen"],
          { x: 0, y: 1310, width: 1320, height: 420 },
          { left: 70, top: 1570, width: 1180, radius: 60 },
        ),
        label("書く", 2005),
        cutScreen(
          screens["text-meal"],
          { x: 242, y: 1768, width: 1030, height: 358 },
          { left: 70, top: 2125, width: 1180, radius: 70 },
          { x: 291, y: 2008, text: "7:30" },
        ),
      ].join(""),
  },
  "tailored-goal": {
    ground: "vivid",
    gull: gullAcrossFirstThree,
    content: ({ screens }) =>
      [
        label("体重の傾向", 850),
        cutScreen(
          screens["weight-trend"],
          { x: 60, y: 847, width: 1200, height: 736 },
          { left: 70, top: 975, width: 1180, radius: 70 },
        ),
        downArrow(1735),
        cutScreen(
          screens["step-guide"],
          { x: 48, y: 1708, width: 1224, height: 573 },
          { left: 70, top: 1930, width: 1180, radius: 60 },
        ),
      ].join(""),
  },
  sources: {
    ground: "tinted",
    content: ({ screens }) =>
      [
        cutScreen(
          screens.dish,
          { x: 60, y: 946, width: 1200, height: 462 },
          { left: 70, top: 810, width: 1180, radius: 70 },
        ),
        cutScreen(
          screens["amount-question"],
          { x: 322, y: 1748, width: 950, height: 394 },
          { left: 70, top: 1310, width: 1180, radius: 70 },
        ),
        ...nutritionSources.map(
          ({ icon, name, role }, index) =>
            `<div class="source" style="top: ${1890 + index * 280}px"><svg viewBox="0 0 100 100" fill="none" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${icon}</svg><p class="name">${name}</p><p class="role">${role}</p></div>`,
        ),
      ].join(""),
  },
  feedback: {
    ground: "plain",
    content: ({ screens }) =>
      [
        label("食べたあとに", 780),
        cutScreen(
          screens["meal-feedback"],
          { x: 322, y: 1582, width: 950, height: 252 },
          { left: 70, top: 900, width: 1180, radius: 60 },
        ),
        cutScreen(
          screens["meal-feedback"],
          { x: 0, y: 1880, width: 1240, height: 155 },
          { left: 70, top: 1245, width: 1180, radius: 50 },
        ),
        label("聞きたいときに", 1475),
        cutScreen(
          screens["photo-estimated"],
          { x: 0, y: 545, width: 1160, height: 430 },
          { left: 70, top: 1595, width: 1180, radius: 60 },
        ),
        label("週のはじめに", 2115),
        cutScreen(
          screens["step-guide"],
          { x: 48, y: 1299, width: 1224, height: 265 },
          { left: 70, top: 2235, width: 1180, radius: 60 },
        ),
      ].join(""),
  },
  "before-eating": {
    ground: "tinted",
    content: ({ screens }) =>
      [
        label("親子丼を選ぶと", 900),
        cutScreen(
          screens["usual-dishes"],
          { x: 382, y: 1458, width: 892, height: 244 },
          { left: 70, top: 1030, width: 1180, radius: 70 },
        ),
        downArrow(1430),
        label("あと何 kcal 残るかが出る", 1640),
        '<div class="cut framed" style="left: 70px; top: 1790px; width: 1180px; height: 960px; border-radius: 70px; background: #fafafd"></div>',
        cutPart(
          screens["usual-dishes"],
          { x: 30, y: 1262, width: 520, height: 100 },
          { left: 90, top: 1810, width: 1130 },
        ),
        ...nutrientColumns.map((x, index) =>
          cutPart(
            screens["usual-dishes"],
            { x, y: 1358, width: 400, height: 84 },
            { left: 110, top: 2050 + index * 228, width: 1100 },
          ),
        ),
      ].join(""),
  },
  widgets: {
    ground: "plain",
    content: ({ screens }) =>
      [
        cutScreen(
          screens["widget-medium"],
          { x: 0, y: 0, width: 1320, height: 900 },
          { left: 70, top: 680, width: 1180, radius: 100 },
        ),
        label("残りだけの小さいサイズも", 1640),
        cutScreen(
          screens["widget-small"],
          { x: 99, y: 287, width: 519, height: 519 },
          { left: 80, top: 1780, width: 780, radius: 150 },
        ),
      ].join(""),
  },
  "first-question": {
    ground: "vivid",
    gull: () => ({ left: -60, top: 2170, width: 1500, opacity: 0.2 }),
    content: ({ screens }) =>
      cutScreen(screens["photo-estimated"], composerToday, {
        left: 70,
        top: 1600,
        width: 1180,
        radius: 70,
      }),
  },
};

const nutrientColumns = [42, 462, 882];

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
  {
    icon: '<path d="M20 48v40h60V48M14 32l8-20h56l8 20v6a12 12 0 0 1-24 0 12 12 0 0 1-24 0 12 12 0 0 1-24 0zM42 88V64h18v24"/>',
    name: "外食の公式の値",
    role: "店名と品名を書くと参照する",
  },
];

const gullHtml = ({ left, top, width, opacity }: Gull) =>
  `<svg class="gull" style="left: ${left}px; top: ${top}px; width: ${width}px" viewBox="100 385 825 225"><path fill="#fff" opacity="${opacity}" d="M111.9 537.3C172.3 494 254 476.9 325 491.6C371.5 500.6 405 521 434.4 540.6C445.9 548.7 451.6 545.5 462.2 534C580.6 418.9 730 392 881.1 439.3C900.7 445.9 912.1 452.4 911.3 454.8C910.5 457.3 901.5 456.5 892.5 456.5C732.5 450.8 541.4 510.4 446.7 596.1C389.5 532.4 240.9 512 124.9 536.5C116 538.9 109.4 540.6 111.9 537.3Z"/></svg>`;

const escapeHtml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
