import type { RecordId } from "../../domain/record-id";

// 写す元の料理の ID を候補の順に並べたもの。名前・量・kcal は端末がキャッシュの料理と材料から出す（#1254）
export type UsualDishes = { dishIds: readonly RecordId[] };
