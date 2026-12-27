import type { RecordId } from "../../domain/record-id";
import type { WriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { AccountSettingsStore } from "./account-settings-store";
import { sendsUsageDataByDefault } from "./sends-usage-data-by-default";

export const changeHealthConditionNoteSetting = (
  store: AccountSettingsStore,
  {
    id: idWhenAbsent,
    remembersHealthConditions,
    receiptId,
  }: { id: RecordId; remembersHealthConditions: boolean; receiptId: WriteReceiptId },
): RecordId => {
  const current = store.find();
  if (current === undefined) {
    store.insert({ id: idWhenAbsent, sendsUsageData: sendsUsageDataByDefault });
  }
  const id = current?.id ?? idWhenAbsent;
  store.saveHealthConditionNoteSetting({ id, remembersHealthConditions });
  store.insertHealthConditionNoteSettingChange({ receiptId, remembersHealthConditions });
  return id;
};
