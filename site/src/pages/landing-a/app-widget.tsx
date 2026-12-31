import { appText } from "./app-text";
import { exampleDay, sumTotals } from "./example-day";

export const AppWidget = () => {
  const { guide, ochazuke, curry } = exampleDay;
  const eaten = sumTotals([ochazuke, curry]);
  const left = appText.number(guide.energyKcal - eaten.energyKcal);
  const arcs = [
    { nutrient: "protein", kcal: eaten.proteinG * 4 },
    { nutrient: "fat", kcal: eaten.fatG * 9 },
    { nutrient: "carbohydrate", kcal: eaten.carbohydrateG * 4 },
  ].map(({ nutrient, kcal }) => ({ nutrient, percent: (kcal / guide.energyKcal) * 100 }));
  return (
    <div
      class="app lp-widget"
      role="img"
      aria-label={`ホーム画面のウィジェットの見本。あと ${left} kcal と、撮る、体重のボタン`}
    >
      <div class="lp-widget-ring">
        <svg viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="44" />
          {arcs.map(({ nutrient, percent }, index) => (
            <circle
              class={`app-arc-${nutrient}`}
              cx="50"
              cy="50"
              r="44"
              pathLength="100"
              stroke-dasharray={`${percent} 100`}
              stroke-dashoffset={
                -arcs.slice(0, index).reduce((total, previous) => total + previous.percent, 0)
              }
              transform="rotate(-90 50 50)"
            />
          ))}
        </svg>
        <span>
          あと<b>{left}</b>kcal
        </span>
      </div>
      <div class="lp-widget-buttons">
        <span>
          <svg viewBox="0 0 24 24">
            <path d="M3 8h4l2-3h6l2 3h4v11H3z" />
            <circle cx="12" cy="13" r="3.6" />
          </svg>
          撮る
        </span>
        <span>
          <svg viewBox="0 0 24 24">
            <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
            <path d="M7.5 9.5a6 6 0 0 1 9 0M12 13.5l2-3" />
          </svg>
          体重
        </span>
      </div>
    </div>
  );
};
