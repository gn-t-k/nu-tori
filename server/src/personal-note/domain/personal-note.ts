import type { RecordId } from "../../domain/record-id";

export type PersonalNote = {
  id: RecordId;
  body: string;
  addedAt: Date;
};
