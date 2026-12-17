import type { RecordId } from "../../domain/record-id";
import type { SentText } from "../../sent-text/domain/sent-text";
import type { ReplyAttempt } from "./reply-attempt";

export type ReplyStore = {
  findWaitingRequests: () => {
    requestId: RecordId;
    sentText: SentText;
    countedOn: string;
    requestedAt: Date;
  }[];
  countGenerationsCountedOn: (countedOn: string) => number;
  findContinuingGenerations: () => (ReplyGenerationOrigin & { attempts: ReplyAttempt[] })[];
  findContinuingGenerationId: (sentTextId: RecordId) => RecordId | undefined;
  findAttempts: (generationId: RecordId) => ReplyAttempt[];
  hasEnded: (generationId: RecordId) => boolean;
  // 文脈の窓で、ユーザーの発言かを決める（#419 の設計判断 39）
  hasRequest: (sentTextId: RecordId) => boolean;
};

export type ReplyGenerationOrigin = {
  generationId: RecordId;
  sentText: SentText;
  requestedAt: Date;
};
