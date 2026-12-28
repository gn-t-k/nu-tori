import type { RecordId } from "../../domain/record-id";

export type AiUtteranceWrite = {
  id: RecordId;
  type: "undo_meal_corrections";
  aiUtteranceId: RecordId;
};
