import { chartGeometry } from "../daily-guide/chart-geometry";
import { dailyGuideExample } from "../daily-guide/daily-guide-example";

const { assertWithin, scale, path } = chartGeometry;

export const AppWeightTrend = () => {
  const { days } = dailyGuideExample;
  const [width, height, left, right, top, bottom] = [320, 180, 30, 20, 14, 30];
  const [lowKg, highKg] = [76, 80];
  const x = scale(0, days.length - 1, left, width - right);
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
      {[76, 77, 78, 79, 80].map((kg) => (
        <>
          <line x1={left} x2={width - right} y1={y(kg)} y2={y(kg)} />
          <text x={left - 6} y={y(kg) + 4} text-anchor="end">
            {kg}
          </text>
        </>
      ))}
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
        [23, "1/28"],
      ].map(([index, label]) => (
        <text x={x(Number(index))} y={height - 10} text-anchor="middle">
          {label}
        </text>
      ))}
    </svg>
  );
};
