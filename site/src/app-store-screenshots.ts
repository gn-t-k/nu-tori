import type { ListingCopy } from "./listing-copy.ts";

// 合成のコマンドが Node のまま読むので、ほかのモジュールを import しない（型は消えるのでよい）
export const appStoreScreenshots: readonly AppStoreScreenshot[] = [
  {
    name: "01",
    headline: { status: "draft", text: "食事の記録は、だいたいでいい" },
    emphasis: "だいたい",
    scene: "rough-records",
  },
  {
    name: "02",
    headline: { status: "draft", text: "数字は、アプリがちゃんと調べる" },
    emphasis: "ちゃんと調べる",
    scene: "sources",
  },
  {
    name: "03",
    headline: { status: "final", text: "今日あとどれだけ食べていいか分かる" },
    emphasis: "あとどれだけ",
    scene: "today-left",
  },
  {
    name: "04",
    headline: { status: "draft", text: "食べていい量は、オーダーメイド" },
    emphasis: "オーダーメイド",
    scene: "tailored-guide",
  },
  {
    name: "05",
    headline: { status: "draft", text: "食べたら、ひとこと返ってくる" },
    emphasis: "ひとこと",
    scene: "feedback",
  },
  {
    name: "06",
    headline: { status: "final", text: "撮り忘れたら、書いて送るだけ" },
    emphasis: "書いて送る",
    scene: "written-meal",
  },
  {
    name: "07",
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
    | "feedback"
    | "written-meal"
    | "goal";
};

// 掲載用の絵に切り出す生の画面。meal-correction と meal-feedback のほかは、撮る UI テストの見本の場面の名前（仕様 #853 の「撮る画面」）
export const listingRawScreens = [
  "photo-estimated",
  "text-meal",
  "dish",
  "step-guide",
  "daily-guide",
  "weekly-review",
  "meal-correction",
  "meal-feedback",
] as const;

export type RawScreenName = (typeof listingRawScreens)[number];
