import type { Nutrition } from "./search-answer";

export type MenuSize = Nutrition & { size: string | null };
export type MenuItem = { name: string; section: string | null; sizes: MenuSize[] };

export type Menu = {
  items: MenuItem[];
  // 値の検査で落とした行。名前と大きさだけを覚えている
  rejectedSizes: { name: string; size: string | null }[];
};
