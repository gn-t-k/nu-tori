import { chartGeometry } from "../../../daily-guide-example/chart-geometry";
import { formatExampleValue } from "../../../daily-guide-example/format-example-value";
import { examplePerson } from "../estimate/example-person";

const { scale } = chartGeometry;
const { kcal } = formatExampleValue;

export const BalanceFigure = () => {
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
          aria-label="食べた分 2,000 kcal と体から使われた分 330 kcal の横棒をつなげると、1日に使った合計 2,330 kcal の横棒と同じ長さになることを示す図。"
        >
          <text class="bar-label" x={left} y={15}>
            食べた分
          </text>
          <text class="bar-label" x={right} y={15} text-anchor="end">
            体から使われた分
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
            1日に使った合計
          </text>
          <rect class="bar" x={left} y={108} width={right - left} height={34} rx="4" />
          <text class="bar-value" x={(left + right) / 2} y={130} text-anchor="middle">
            {kcal(expenditureKcal)} kcal
          </text>
        </svg>
      </div>
      <figcaption>
        {
          "減った 0.6 kg は約 4,620 kcal で、14 日で割ると1日あたり 330 kcal です。食べた 2,000 kcal にこの 330 kcal を足すと、1日に使った約 2,330 kcal になります。"
        }
      </figcaption>
    </figure>
  );
};
