import type { RecordId } from "../../domain/record-id";

export type AiUtterance = {
  id: RecordId;
  body: string;
  sentTextId: RecordId;
  mealIds: RecordId[];
};
