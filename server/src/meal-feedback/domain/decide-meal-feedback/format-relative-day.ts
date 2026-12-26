export const formatRelativeDay = (daysAgo: number): string => {
  if (daysAgo === 1) {
    return "昨日";
  }
  return daysAgo === 2 ? "おととい" : `${daysAgo}日前`;
};
