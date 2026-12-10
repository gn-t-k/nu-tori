import type { ListingCopy } from "./listing-copy.ts";

// 合成のコマンドが Node のまま読むので、ほかのモジュールを import しない（型は消えるのでよい）
export const appStoreScreenshots: readonly AppStoreScreenshot[] = [
  {
    name: "01",
    headline: { status: "final", text: "今日あとどれだけ食べていいか分かる" },
    emphasis: "あとどれだけ",
    screen: "today-summary",
  },
  {
    name: "02",
    headline: { status: "final", text: "食べていい量が、体重で毎週変わる" },
    emphasis: "食べていい量",
    screen: "step-guide",
  },
  {
    name: "03",
    headline: { status: "final", text: "食べる前に、撮って送るだけ" },
    emphasis: "撮って送る",
    screen: "photo-estimated",
  },
  {
    name: "04",
    headline: { status: "final", text: "撮り忘れたら、書いて送るだけ" },
    emphasis: "書いて送る",
    screen: "text-meal",
  },
  {
    name: "05",
    headline: { status: "final", text: "このままで目標に届くかが見える" },
    emphasis: "目標に届くか",
    screen: "weekly-review",
  },
  {
    name: "06",
    headline: { status: "final", text: "材料ごとの量から、栄養を計算" },
    emphasis: "材料ごとの量",
    screen: "dish",
  },
];

export type AppStoreScreenshot = {
  name: string;
  headline: ListingCopy;
  emphasis: string;
  screen: RawScreenName;
};

// 名前は撮る UI テストとの約束（仕様 #853 の「撮る画面」）。goal-proposals から下は、考え方のページに載せる画面（#1118）
type RawScreenName =
  | "step-weigh"
  | "step-photo"
  | "step-guide"
  | "photo-estimated"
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
