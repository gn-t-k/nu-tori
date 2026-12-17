export const formatExampleValue = {
  kcal: (kcal: number) => Math.round(kcal).toLocaleString("en-US"),
  kg: (kg: number, digits: 1 | 2) => Math.abs(kg).toFixed(digits),
  signedKg: (kg: number) => `${kg < 0 ? "−" : "+"}${Math.abs(kg).toFixed(2)}`,
  monthDay: (calendarDay: string) => {
    const [, month, day] = calendarDay.split("-").map(Number);
    return `${month}月${day}日`;
  },
  shortMonthDay: (calendarDay: string) => {
    const [, month, day] = calendarDay.split("-").map(Number);
    return `${month}/${day}`;
  },
  dayOfMonth: (calendarDay: string) => Number(calendarDay.split("-")[2]),
};
