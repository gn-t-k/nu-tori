import type { ListingCopy } from "./listing-copy.ts";

// 合成のコマンドが Node のまま読むので、ほかのモジュールを import しない（型は消えるのでよい）
export const appStoreScreenshots: readonly AppStoreScreenshot[] = [
  {
    name: "01",
    headline: { status: "final", text: "痩せる習慣は\n食事の記録から" },
    caption: { status: "final", text: "食べたものを送るだけで始められます" },
    scene: "start-recording",
  },
  {
    name: "02",
    headline: { status: "final", text: "撮る 選ぶ 書く\nどれでも記録完了" },
    caption: { status: "final", text: "習慣化のために手間を極限まで省きました" },
    scene: "three-ways",
  },
  {
    name: "03",
    headline: { status: "final", text: "あなたの体に\n合わせた目標" },
    caption: { status: "final", text: "食べた量と体重から毎週計算し直します" },
    scene: "tailored-goal",
  },
  {
    name: "04",
    headline: { status: "final", text: "ざっくり送っても\n正確に近づける" },
    caption: { status: "final", text: "AI が材料と量に分けて計算します" },
    scene: "sources",
  },
  {
    name: "05",
    headline: { status: "final", text: "目標に届くまで\n声をかける" },
    caption: { status: "final", text: "次の食事の考え方が分かります" },
    scene: "feedback",
  },
  {
    name: "06",
    headline: { status: "final", text: "お店で聞ける\n今日のおすすめ" },
    caption: { status: "final", text: "残りのカロリーと栄養に合う品を答えます" },
    scene: "shop-advice",
  },
  {
    name: "07",
    headline: { status: "final", text: "あなたの\n食べ方を覚える" },
    caption: { status: "final", text: "好みや事情を次からの提案に生かします" },
    scene: "personal-notes",
  },
  {
    name: "08",
    headline: { status: "final", text: "ウィジェット対応" },
    caption: { status: "final", text: "カロリーと PFC の残りをホーム画面で" },
    scene: "widgets",
  },
  {
    name: "09",
    headline: { status: "final", text: "今日\nなに\n食べた？" },
    caption: { status: "final", text: "その答えが良い習慣の1日目になります" },
    scene: "first-question",
  },
];

export type AppStoreScreenshot = {
  name: string;
  headline: ListingCopy;
  caption: ListingCopy;
  scene:
    | "start-recording"
    | "three-ways"
    | "tailored-goal"
    | "sources"
    | "feedback"
    | "shop-advice"
    | "personal-notes"
    | "widgets"
    | "first-question";
};

export const listingRawScreens = [
  "photo-estimated",
  "shop-advice",
  "text-meal",
  "dish",
  "step-guide",
  "weight-trend",
  "meal-feedback",
  "amount-question",
  "personal-note-remembered",
  "personal-notes",
  "usual-dish-chosen",
  "widget-medium",
  "widget-small",
] as const satisfies readonly (RawScreenName | UiTestScreenshotName)[];

export type ListingRawScreenName = (typeof listingRawScreens)[number];

type UiTestScreenshotName =
  | "meal-feedback"
  | "amount-question"
  | "personal-note-remembered"
  | "personal-notes"
  | "usual-dish-chosen"
  | "widget-medium"
  | "widget-small";

// 名前は撮る UI テストとの約束（仕様 #853 の「撮る画面」）。goal-proposals から下は、考え方のページに載せる画面（#1118）
type RawScreenName =
  | "step-weigh"
  | "step-photo"
  | "step-guide"
  | "photo-estimated"
  | "nutrition-label"
  | "text-meal"
  | "dish"
  | "weekly-review"
  | "today-summary"
  | "goal-proposals"
  | "day-summary"
  | "week-food"
  | "weight-trend"
  | "daily-guide"
  | "photo-meal"
  | "shop-advice";
