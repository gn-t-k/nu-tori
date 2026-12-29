export const parseMinuteOfDay = (localTime: string): number => {
  const [hour, minute] = localTime.split(":").map(Number);
  if (hour === undefined || minute === undefined) {
    throw new Error("時刻を HH:mm で読めない");
  }
  return hour * 60 + minute;
};
