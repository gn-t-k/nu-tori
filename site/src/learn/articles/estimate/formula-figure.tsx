import { chartGeometry } from "../../../daily-guide-example/chart-geometry";
import { formatExampleValue } from "../../../daily-guide-example/format-example-value";
import { examplePerson } from "./example-person";

const { scale } = chartGeometry;
const { kcal } = formatExampleValue;

const roundToTen = (value: number) => Math.round(value / 10) * 10;

export const FormulaFigure = ({ caption }: { caption: string }) => {
  const { restingKcal, leastActive, lightlyActive } = examplePerson;
  const [width, height, left, right] = [360, 226, 4, 356];
  const x = scale(0, lightlyActive.kcal, left, right);
  const bars = [
    { label: "じっとしていても使う分", kcal: restingKcal, muted: true },
    {
      label: `あまり動かない（× ${leastActive.factor.toFixed(2)}）`,
      kcal: leastActive.kcal,
      muted: false,
    },
    {
      label: `軽く動く（× ${lightlyActive.factor.toFixed(2)}）`,
      kcal: lightlyActive.kcal,
      muted: false,
    },
  ];
  const [rowHeight, barTop, barHeight] = [62, 22, 30];
  const differenceY = 3 * rowHeight + 12;
  return (
    <figure class="figure">
      <div class="figure-scroll">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Aさんの式の答え。${bars.map((bar) => `${bar.label}は約 ${kcal(roundToTen(bar.kcal))} kcal`).join("、")}`}
        >
          {bars.map((bar, i) => (
            <>
              <text class="bar-label" x={left} y={i * rowHeight + 15}>
                {bar.label}
              </text>
              <rect
                class={bar.muted ? "bar muted" : "bar"}
                x={left}
                y={i * rowHeight + barTop}
                width={x(bar.kcal) - left}
                height={barHeight}
                rx="4"
              />
              <text
                class={bar.muted ? "bar-value muted" : "bar-value"}
                x={x(bar.kcal) - 8}
                y={i * rowHeight + barTop + 20}
                text-anchor="end"
              >
                {kcal(roundToTen(bar.kcal))} kcal
              </text>
            </>
          ))}
          <line
            class="marker"
            x1={x(leastActive.kcal)}
            x2={x(leastActive.kcal)}
            y1={rowHeight + barTop + barHeight}
            y2={differenceY + 6}
          />
          <line
            class="gap"
            x1={x(leastActive.kcal)}
            x2={x(lightlyActive.kcal)}
            y1={differenceY}
            y2={differenceY}
          />
          <text class="bar-label" x={right} y={differenceY + 20} text-anchor="end">
            約 {kcal(Math.round((lightlyActive.kcal - leastActive.kcal) / 100) * 100)} kcal の差
          </text>
        </svg>
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
};
