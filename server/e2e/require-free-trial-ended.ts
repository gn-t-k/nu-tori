import type { DeviceSession } from "./device-client";
import { computeTodayOfStartedOn } from "./compute-today-of-started-on";
import { expiredAccountAgeDays } from "./expired-account-age-days";
import { readFreeTrialLastDay } from "./read-free-trial-last-day";

export const requireFreeTrialEnded = async (session: DeviceSession): Promise<void> => {
  const freeTrialLastDay = await readFreeTrialLastDay(session);
  if (freeTrialLastDay === undefined || freeTrialLastDay >= computeTodayOfStartedOn()) {
    throw new Error(
      `${expiredAccountAgeDays}日前に使い始めたことにしても、無料体験が終わっていない（開発用の BILLING_STARTED_ON を30日より前の日にする。最後の日: ${freeTrialLastDay ?? "なし"}）`,
    );
  }
};
