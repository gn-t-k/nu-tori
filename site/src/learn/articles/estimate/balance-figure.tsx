import { chartGeometry } from "../../../daily-guide-example/chart-geometry";
import { formatExampleValue } from "../../../daily-guide-example/format-example-value";
import { examplePerson } from "./example-person";

const { scale } = chartGeometry;
const { kcal } = formatExampleValue;

export const BalanceFigure = ({ caption }: { caption: string }) => {
  const { averageIntakeKcal, fromBodyKcal, expenditureKcal } = examplePerson;
  const [width, height, left, right] = [360, 156, 4, 356];
  const x = scale(0, expenditureKcal, left, right);
  const seamX = x(averageIntakeKcal);
  return (
    <figure class="figure">
      <div class="figure-scroll">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Aさんの1日。食べた ${kcal(averageIntakeKcal)} kcal と、体脂肪などから使われた ${kcal(fromBodyKcal)} kcal を足すと、使った ${kcal(expenditureKcal)} kcal になる`}
        >
          <text class="bar-label" x={left} y={15}>
            食べた分
          </text>
          <text class="bar-label" x={right} y={15} text-anchor="end">
            体脂肪などから
          </text>
          <rect class="bar muted" x={left} y={24} width={seamX - left - 1} height={34} rx="4" />
          <rect class="bar" x={seamX + 1} y={24} width={right - seamX - 1} height={34} rx="4" />
          <text class="bar-value muted" x={(left + seamX) / 2} y={46} text-anchor="middle">
            {kcal(averageIntakeKcal)} kcal
          </text>
          <text class="bar-value" x={(seamX + right) / 2} y={46} text-anchor="middle">
            {kcal(fromBodyKcal)}
          </text>
          <path class="gap" d={`M${left} 68v8H${right}v-8`} />
          <text class="bar-label" x={left} y={98}>
            1日に使ったカロリー
          </text>
          <rect class="bar" x={left} y={108} width={right - left} height={34} rx="4" />
          <text class="bar-value" x={(left + right) / 2} y={130} text-anchor="middle">
            {kcal(expenditureKcal)} kcal
          </text>
        </svg>
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
};
