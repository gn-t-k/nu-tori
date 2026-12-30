import type { ListingCopy } from "./listing-copy.ts";

// 合成のコマンドが Node のまま読むので、ほかのモジュールを import しない（型は消えるのでよい）
export const appStoreScreenshots: readonly AppStoreScreenshot[] = [
  {
    name: "01",
    headline: { status: "final", text: "かんたん入力で記録を習慣に" },
    emphasis: "記録を習慣に",
    scene: "rough-records",
  },
  {
    name: "02",
    headline: { status: "final", text: "正確さはアプリの仕事" },
    emphasis: "アプリの仕事",
    scene: "sources",
  },
  {
    name: "03",
    headline: { status: "final", text: "続けるほどオーダーメイドの目安" },
    emphasis: "オーダーメイド",
    scene: "tailored-guide",
  },
  {
    name: "04",
    headline: { status: "final", text: "あなたの食べ方を覚えてくれる" },
    emphasis: "覚えてくれる",
    scene: "personal-notes",
  },
  {
    name: "05",
    headline: { status: "final", text: "今日あとどれだけ食べていいか分かる" },
    emphasis: "あとどれだけ",
    scene: "today-left",
  },
  {
    name: "06",
    headline: { status: "final", text: "食べたらひとこと返ってくる" },
    emphasis: "ひとこと",
    scene: "feedback",
  },
  {
    name: "07",
    headline: { status: "final", text: "撮り忘れたら書いて送るだけ" },
    emphasis: "書いて送る",
    scene: "written-meal",
  },
  {
    name: "08",
    headline: { status: "final", text: "このままで目標に届くかが見える" },
    emphasis: "目標に届くか",
    scene: "goal",
  },
];

export type AppStoreScreenshot = {
  name: string;
  headline: ListingCopy;
  emphasis: string;
  scene:
    | "rough-records"
    | "sources"
    | "today-left"
    | "tailored-guide"
    | "personal-notes"
    | "feedback"
    | "written-meal"
    | "goal";
};

export const listingRawScreens = [
  "photo-estimated",
  "nutrition-label",
  "text-meal",
  "dish",
  "step-weigh",
  "step-guide",
  "weight-trend",
  "weekly-review",
  "meal-correction",
  "meal-feedback",
  "amount-question",
  "usual-dishes",
  "personal-note-remembered",
  "personal-notes",
] as const satisfies readonly (RawScreenName | UiTestScreenshotName)[];

export type ListingRawScreenName = (typeof listingRawScreens)[number];

type UiTestScreenshotName =
  | "meal-correction"
  | "meal-feedback"
  | "amount-question"
  | "usual-dishes"
  | "personal-note-remembered"
  | "personal-notes";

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
  | "photo-meal";
