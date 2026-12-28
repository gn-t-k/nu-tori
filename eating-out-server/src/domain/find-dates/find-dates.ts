export type WrittenDate = { firstDay: string; lastDay: string };

export const findDates = (text: string): WrittenDate[] => {
  const readable = text.normalize("NFKC");
  return [
    ...[...readable.matchAll(japaneseDate)].map(({ groups: { year, reiwa, month, day } = {} }) =>
      toWrittenDate(year ?? toYearOfReiwa(reiwa), month, day),
    ),
    ...[...readable.matchAll(separatedDate)].map(({ groups: { year, month, day } = {} }) =>
      toWrittenDate(year, month, day),
    ),
  ].filter((date) => date !== undefined);
};

export const removeDates = (text: string): string =>
  text
    .normalize("NFKC")
    .replaceAll(japaneseDate, "")
    .replaceAll(separatedDate, "")
    .replaceAll(dateWithoutYear, "");

const japaneseDate =
  /(?:(?<!\d)(?<year>20\d\d)|令和\s*(?<reiwa>\d{1,2}|元))\s*年\s*(?<month>\d{1,2})\s*月(?:\s*(?<day>\d{1,2})\s*日)?/gu;
const separatedDate =
  /(?<!\d)(?<year>20\d\d)(?<separator>[/.-])(?<month>\d{1,2})\k<separator>(?<day>\d{1,2})(?!\d)/gu;
const dateWithoutYear = /\d{1,2}\s*月\s*\d{1,2}\s*日/gu;

const toYearOfReiwa = (reiwa: string | undefined): number =>
  2018 + (reiwa === "元" ? 1 : Number(reiwa));

const toWrittenDate = (
  year: string | number | undefined,
  monthText: string | undefined,
  dayText: string | undefined,
): WrittenDate | undefined => {
  const month = Number(monthText);
  const endOfMonth = new Date(Date.UTC(Number(year), month, 0)).getUTCDate();
  const toDay = (day: number): string =>
    new Date(Date.UTC(Number(year), month - 1, day)).toISOString().slice(0, 10);
  if (month < 1 || month > 12) return undefined;
  if (dayText === undefined) return { firstDay: toDay(1), lastDay: toDay(endOfMonth) };
  const day = Number(dayText);
  return day >= 1 && day <= endOfMonth ? { firstDay: toDay(day), lastDay: toDay(day) } : undefined;
};
