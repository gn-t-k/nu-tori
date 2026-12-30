export const toDayInJapan = (time: Date): string =>
  new Date(time.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);

export const startDayInJapan = (time: Date): Date =>
  new Date(`${toDayInJapan(time)}T00:00:00+09:00`);

export const startMonthInJapan = (time: Date): Date =>
  new Date(`${toDayInJapan(time).slice(0, 7)}-01T00:00:00+09:00`);
