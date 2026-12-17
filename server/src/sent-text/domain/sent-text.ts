import type { RecordId } from "../../domain/record-id";

export type SentText = {
  id: RecordId;
  body: string;
  sentAt: Date;
  timeZone: string;
};
