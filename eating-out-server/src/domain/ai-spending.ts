import type { ResearchKind } from "./ai-purpose";

// 費用は今月の分。店の見分けの上限は、費用でなく1日の回数で決まる
export type AiSpending = {
  research: Record<ResearchKind, { dollars: number; dollarsPerMonth: number }>;
  searches: { today: number; perDay: number };
  identification: { dollars: number; callsToday: number; callsPerDay: number };
};
