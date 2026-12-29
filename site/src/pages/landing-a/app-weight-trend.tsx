import { chartGeometry } from "../daily-guide/chart-geometry";
import { dailyGuideExample } from "../daily-guide/daily-guide-example";

const { assertWithin, scale, path } = chartGeometry;

export const AppWeightTrend = () => {
  const days = dailyGuideExample.days.slice(0, 17);
  const [width, height, left, right, top, bottom] = [320, 180, 30, 20, 14, 30];
  const [lowKg, highKg] = [77, 80];
  const daysBeforeStart = 11;
  const x = scale(-daysBeforeStart, days.length - 1, left, width - right);
  const y = scale(lowKg, highKg, height - bottom, top);
  assertWithin(
    "LP の体重の傾向",
    days.flatMap(({ weightKg, trendKg }) => [weightKg, trendKg]),
    lowKg,
    highKg,
  );
  return (
    <svg
      class="app-weight-trend"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="毎日の体重の点と、ならした体重の傾向の線"
    >
      {[77, 78, 79, 80].map((kg) => (
        <>
          <line class="app-trend-grid" x1={left} x2={width - right} y1={y(kg)} y2={y(kg)} />
          <text x={left - 6} y={y(kg) + 4} text-anchor="end">
            {kg}
          </text>
        </>
      ))}
      <line class="app-trend-start" x1={x(0)} x2={x(0)} y1={top} y2={height - bottom} />
      <text x={x(0) + 5} y={top + 13}>
        使い始め
      </text>
      {days.map(({ weightKg }, index) => (
        <circle cx={x(index)} cy={y(weightKg)} r="2.6" />
      ))}
      <path d={path(days.map(({ trendKg }, index) => [x(index), y(trendKg)]))} />
      <text x={width - right - 4} y={y(lowKg) - 7} text-anchor="end">
        ↓ 目標 {dailyGuideExample.person.targetWeightKg} kg
      </text>
      {[
        [2, "1/7"],
        [9, "1/14"],
        [16, "1/21"],
      ].map(([index, label]) => (
        <text x={x(Number(index))} y={height - 10} text-anchor="middle">
          {label}
        </text>
      ))}
    </svg>
  );
};
