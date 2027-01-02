// requester は、1人あたりの1日の上限を数えるための、日ごとに変わる符号。省けば数えない
export type SearchQuery = {
  shop: string;
  // 品の言葉。大きさもここに入れる
  item: string;
  requester?: string;
};

export type SearchAnswer =
  | (FoundItems & { match: "exact" | "name" | "similar" })
  // itemNames は、値を確かめられずに落とした品も含む、その店の品の名前
  | (ItemNotOnMenuAnswer & { itemNames: string[] })
  | AnswerWithoutItems;

export type MenuQuery = {
  shop: string;
  // 省けば、店の品を全部返す
  item?: string;
  requester?: string;
};

// omittedItems は、返事の大きさの上限で返さなかった品と、値を確かめられずに落とした見分けのつかない品の数
export type MenuAnswer = FoundItems | ItemNotOnMenuAnswer | AnswerWithoutItems;

export type FoundItems = {
  answer: "found";
  items: FoundItem[];
  omittedItems: number;
  source: { shop: string; url: string; checkedAt: string; expiresAt: string };
  stale: boolean;
  working: boolean;
};

export type AnswerWithoutItems =
  | { answer: "choose_shop"; shops: string[] }
  | { answer: "pending"; retryAfterSeconds: number }
  | NotFoundAnswer
  | FailedAnswer;

// retryAfterSeconds の null は、いつ聞き直せばよいかを秒で言えないこと
export type NotFoundAnswer =
  | { answer: "not_found"; reason: "unknown_shop"; retryAfterSeconds: number }
  | {
      answer: "not_found";
      reason: "unverified_site" | "not_published" | "unreadable";
      shop: string;
      retryAfterSeconds: number;
    }
  | { answer: "not_found"; reason: "value_rejected"; shop: string; retryAfterSeconds: null }
  | { answer: "not_found"; reason: "stopped"; shop?: string; retryAfterSeconds: null };

type ItemNotOnMenuAnswer = {
  answer: "not_found";
  reason: "not_on_menu";
  shop: string;
  retryAfterSeconds: null;
};

export type FailedAnswer =
  | { answer: "failed"; reason: "invalid_shop"; retryAfterSeconds: null }
  | {
      answer: "failed";
      reason: "source_error" | "daily_limit" | "monthly_limit";
      retryAfterSeconds: number;
    };

export type FoundItem = { name: string; section: string | null; sizes: FoundSize[] };

export type FoundSize = Nutrition & {
  size: string | null;
  firstRegisteredAt: string;
  valuesChangedAt: string;
};

// null は、店が公表していないこと。0 とは違う
export type Nutrition = {
  kcal: number;
  protein: number | null;
  fat: number | null;
  carbohydrate: number | null;
  salt: number | null;
  others: { nutrient: string; amount: number; unit: NutrientUnit }[];
};

export const nutrientUnits = ["g", "mg", "µg", "μg", "kcal", "kJ", "ml", "%"] as const;
export type NutrientUnit = (typeof nutrientUnits)[number];
