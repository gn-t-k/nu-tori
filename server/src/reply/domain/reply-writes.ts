import type { ReplyEvents } from "./reply-events";

export type ReplyWrites = {
  request: (request: ReplyEvents["request"]) => void;
  halt: (halt: ReplyEvents["halt"]) => void;
  beginGeneration: (generation: ReplyEvents["generation"]) => void;
  beginAttempt: (attempt: ReplyEvents["attempt"]) => void;
  recordAttemptResult: (attemptResult: ReplyEvents["attemptResult"]) => void;
  reply: (reply: ReplyEvents["utterance"]) => void;
  abandon: (abandonment: ReplyEvents["abandonment"]) => void;
};
