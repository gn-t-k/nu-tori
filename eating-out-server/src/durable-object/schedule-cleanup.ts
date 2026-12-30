import { startDayInJapan } from "../domain/to-day-in-japan";

// 誰にも聞かれない日が続いても消えるように、日付が変わったらアラームで片付ける
export const scheduleCleanup = async (storage: DurableObjectStorage, now: Date): Promise<void> => {
  if ((await storage.getAlarm()) !== null) return;
  await storage.setAlarm(startDayInJapan(new Date(now.getTime() + 86_400_000)));
};
