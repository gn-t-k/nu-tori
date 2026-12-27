import { chartGeometry } from "../../../daily-guide-example/chart-geometry";
import { examplePerson } from "./example-person";

const { assertWithin, scale } = chartGeometry;

export const WeeklyAverageFigure = () => {
  const { dailyWeightsKg, firstWeekAverageKg, thirdWeekAverageKg, weightLossKg } = examplePerson;
  const weights = dailyWeightsKg.flat();
  const [width, height, left, right, top, bottom] = [360, 232, 34, 62, 24, 30];
  const [lowKg, highKg] = [76.8, 78.6];
  assertWithin("3週間の体重の図", weights, lowKg, highKg);
  const x = scale(-0.5, weights.length - 0.5, left, width - right);
  const y = scale(lowKg, highKg, height - bottom, top);
  const averages = [
    { week: 0, kg: firstWeekAverageKg, label: "1週目の平均" },
    { week: 2, kg: thirdWeekAverageKg, label: "3週目の平均" },
  ];
  const gapX = width - right + 10;
  return (
    <figure class="figure">
      <div class="figure-scroll">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Aさんの3週間の毎朝の体重を表した点グラフ。体重の点は日ごとに上下しているが、1週目の平均は 78.0 kg、3週目の平均は 77.4 kg の横線で示され、2つの平均の差は 0.6 kg 減となっている。"
        >
          {[77, 77.5, 78, 78.5].map((tick) => (
            <>
              <line class="grid" x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} />
              <text class="tick" x={left - 6} y={y(tick) + 4} text-anchor="end">
                {tick.toFixed(1)}
              </text>
            </>
          ))}
          <text class="tick" x={left - 6} y={top - 10} text-anchor="end">
            kg
          </text>
          {[7, 14].map((day) => (
            <line
              class="marker"
              x1={x(day - 0.5)}
              x2={x(day - 0.5)}
              y1={top}
              y2={height - bottom}
            />
          ))}
          {weights.map((weight, i) => (
            <circle class="dot" cx={x(i).toFixed(1)} cy={y(weight).toFixed(1)} r="3.5" />
          ))}
          {averages.map(({ week, kg, label }) => (
            <>
              <line
                class="trend"
                x1={x(week * 7 - 0.3)}
                x2={x(week * 7 + 6.3)}
                y1={y(kg)}
                y2={y(kg)}
              />
              <text
                class="series-label"
                x={x(week * 7 + 3)}
                y={week === 0 ? top - 8 : height - bottom - 6}
                text-anchor="middle"
              >
                {label} {kg.toFixed(1)}
              </text>
            </>
          ))}
          <line
            class="predicted"
            x1={x(6.3)}
            x2={gapX}
            y1={y(firstWeekAverageKg)}
            y2={y(firstWeekAverageKg)}
          />
          <path
            class="gap"
            d={`M${gapX - 4} ${y(firstWeekAverageKg)}h8M${gapX} ${y(firstWeekAverageKg)}V${y(thirdWeekAverageKg)}M${gapX - 4} ${y(thirdWeekAverageKg)}h8`}
          />
          <text
            class="gap-label"
            x={gapX + 7}
            y={(y(firstWeekAverageKg) + y(thirdWeekAverageKg)) / 2 + 4}
          >
            {weightLossKg.toFixed(1)} kg
          </text>
          {["1週目", "2週目", "3週目"].map((label, week) => (
            <text class="tick" x={x(week * 7 + 3)} y={height - 10} text-anchor="middle">
              {label}
            </text>
          ))}
        </svg>
      </div>
      <figcaption>
        {
          "Aさんの3週間の毎朝の体重。日々上下していますが、1週目の平均（78.0 kg）と3週目の平均（77.4 kg）を比べると 0.6 kg 減っています。"
        }
      </figcaption>
    </figure>
  );
};
