import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";

// 端末と同じ数え方（docs/agents/shared-rules.md）
export const isAcceptableSentTextBody = (body: string): boolean =>
  isWithinAcceptedRange("sentTextBodyTrimmedLength", Array.from(body.trim()).length);
