import type { SentText } from "../../../sent-text/domain/sent-text";
import type { ReplyContext } from "../reply-context";
import { assembleReplyContext } from "./assemble-reply-context";
import { readReplyContextSource } from "./read-reply-context-source";

export const buildReplyContext = (
  stores: Parameters<typeof readReplyContextSource>[0],
  sentText: SentText,
  now: Date,
): ReplyContext => assembleReplyContext(readReplyContextSource(stores, sentText, now));
