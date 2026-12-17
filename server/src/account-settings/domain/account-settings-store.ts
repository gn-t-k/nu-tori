import type { WriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { AccountSettings } from "./account-settings";

export type AccountSettingsStore = {
  find: () => AccountSettings | undefined;
  insert: (settings: AccountSettings) => void;
  update: (sendsUsageData: boolean) => void;
  insertChange: (change: { receiptId: WriteReceiptId; sendsUsageData: boolean }) => void;
};
