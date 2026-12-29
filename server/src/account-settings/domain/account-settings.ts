import type { RecordId } from "../../domain/record-id";

export type AccountSettings = {
  id: RecordId;
  sendsUsageData: boolean;
  showsMealFeedback: boolean | undefined;
  remembersFromConversation: boolean | undefined;
  remembersHealthConditions: boolean | undefined;
  remindsMeals: boolean | undefined;
  remindsWeight: boolean | undefined;
};
