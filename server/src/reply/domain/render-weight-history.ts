import type { WeightHistory } from "../../weight-trend/domain/summarize-weight-history";
import { formatDaySpan, formatDayWithYear } from "./format-day-span";
import { formatNumber } from "./format-nutrients";

export const renderWeightHistory = ({
  measuredDayCount,
  change,
  lightest,
  heaviest,
  groups,
}: WeightHistory): string =>
  measuredDayCount === 0 || change === undefined || lightest === undefined || heaviest === undefined
    ? "この期間に体重の記録は無い"
    : [
        `体重の傾向（日ごとの上下をならした値）: ${renderDay(change.from.calendarDay, change.from.trendKg)} から ${renderDay(change.to.calendarDay, change.to.trendKg)}。${renderChange(change)}`,
        `量った体重でいちばん軽かったのは ${renderDay(lightest.calendarDay, lightest.weightKg)}、いちばん重かったのは ${renderDay(heaviest.calendarDay, heaviest.weightKg)}`,
        `量った日: ${measuredDayCount}日`,
        ...groups.map(
          ({ span, measuredDayCount: measuredDaysInSpan, lastTrendKg }) =>
            `- ${formatDaySpan(span)}: ${
              measuredDaysInSpan === 0 || lastTrendKg === undefined
                ? "量っていない"
                : `終わりの傾向 ${formatNumber(lastTrendKg, 1)} kg（量った日 ${measuredDaysInSpan}日）`
            }`,
        ),
      ].join("\n");

const renderDay = (calendarDay: string, weightKg: number): string =>
  `${formatDayWithYear(calendarDay)} の ${formatNumber(weightKg, 1)} kg`;

const renderChange = ({ from, to }: NonNullable<WeightHistory["change"]>): string => {
  const changeKg = Number((roundToTenth(to.trendKg) - roundToTenth(from.trendKg)).toFixed(1));
  return changeKg === 0
    ? "変わっていない"
    : `${formatNumber(Math.abs(changeKg), 1)} kg ${changeKg > 0 ? "増えた" : "減った"}`;
};

const roundToTenth = (weightKg: number): number => Number(weightKg.toFixed(1));
