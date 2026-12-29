import type { ListingCopy } from "./listing-copy.ts";

// 合成のコマンドが Node のまま読むので、ほかのモジュールを import しない（型は消えるのでよい）
export const appStoreScreenshots: readonly AppStoreScreenshot[] = [
  {
    name: "01",
    headline: { status: "final", text: "記録は、正確さより続けること" },
    emphasis: "続けること",
    scene: "rough-records",
  },
  {
    name: "02",
    headline: { status: "final", text: "正確さは、アプリの仕事" },
    emphasis: "アプリの仕事",
    scene: "sources",
  },
  {
    name: "03",
    headline: { status: "final", text: "続けるほど、オーダーメイドの目安" },
    emphasis: "オーダーメイド",
    scene: "tailored-guide",
  },
  {
    name: "04",
    headline: { status: "final", text: "今日あとどれだけ食べていいか分かる" },
    emphasis: "あとどれだけ",
    scene: "today-left",
  },
  {
    name: "05",
    headline: { status: "final", text: "食べたら、ひとこと返ってくる" },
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
