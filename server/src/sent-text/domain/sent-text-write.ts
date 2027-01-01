import type { RecordId } from "../../domain/record-id";
import type { SentText } from "./sent-text";

export type SentTextWrite = { id: RecordId } & (
  | {
      type: "create_sent_text";
      sentText: SentText;
      requestsPersonalNoteReading: boolean;
      showsMealCorrections: boolean;
    }
  | { type: "resend_sent_text_as_conversation"; sentTextId: RecordId }
  | { type: "resend_sent_text"; sentTextId: RecordId }
  | { type: "record_photo_conversation_as_meal"; sentTextId: RecordId }
);

export const sentTextWriteTypes: readonly string[] = Object.keys({
  create_sent_text: true,
  resend_sent_text_as_conversation: true,
  resend_sent_text: true,
  record_photo_conversation_as_meal: true,
} satisfies Record<SentTextWrite["type"], true>);
