import { retryDays } from "./retry-days";

// 当たらなかった呼び名には、利用者の書いた言葉がそのまま残る。聞き直すまでの間隔より長くは要らない
export const lookupRetentionDays = retryDays.unknownShop;
