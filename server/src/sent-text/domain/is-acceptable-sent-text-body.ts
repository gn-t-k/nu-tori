import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";

// 端末と同じ数になるよう、UTF-16 の単位でなくコードポイントで数える（docs/agents/shared-rules.md）
export const isAcceptableSentTextBody = (body: string): boolean =>
  isWithinAcceptedRange("sentTextBodyTrimmedLength", Array.from(body.trim()).length);
