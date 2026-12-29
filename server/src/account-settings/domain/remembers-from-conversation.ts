import type { AccountSettings } from "./account-settings";

export const remembersFromConversation = (settings: AccountSettings | undefined): boolean =>
  settings?.remembersFromConversation !== false;
