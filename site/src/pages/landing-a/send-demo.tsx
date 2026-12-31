import { AppMealCard } from "./app-meal-card";
import { PhoneStatusBar } from "./phone-status-bar";
import { AppTodayIntake } from "./app-today-intake";
import { breakAtPhrases } from "../../break-at-phrases";
import { exampleDay } from "./example-day";
import type { MealSummary } from "./meal-summary";

const { guide, ochazuke, curry, onigiri, oyakodon, granolaBar } = exampleDay;

type Entry = {
  key: string;
  label: string;
  meal: MealSummary;
  eatenTime: string;
} & ({ kind: "photo" } | { kind: "dish"; amount: string } | { kind: "text"; text: string });

const entries: readonly Entry[] = [
  { key: "curry", kind: "photo", label: "カレーの写真", meal: curry, eatenTime: "12:30" },
  {
    key: "onigiri",
    kind: "dish",
    label: "いつものおにぎり",
    amount: "2個",
    meal: onigiri,
    eatenTime: "15:00",
  },
  {
    key: "oyakodon",
    kind: "text",
    label: "「夜は親子丼食べた」",
    text: "夜は親子丼食べた",
    meal: oyakodon,
    eatenTime: "19:00",
  },
  { key: "label", kind: "photo", label: "成分表の写真", meal: granolaBar, eatenTime: "20:30" },
];

export const SendDemo = () => (
  <div
    class="app lp-demo"
    data-demo
    data-guide-kcal={guide.energyKcal}
    data-eaten-kcal={ochazuke.totals.energyKcal}
    role="group"
    aria-label="nu-tori の見本。食べたものを送って試せます"
  >
    <PhoneStatusBar />
    <div class="lp-demo-log" data-demo-log tabindex={0} aria-live="polite">
      <span class="lp-demo-day">今日</span>
      <span class="lp-demo-weight">
        72.4 kg <span class="app-secondary">7:00</span>
      </span>
      <AppMealCard meal={ochazuke} sentText="朝はお茶漬けを食べた" eatenTime="7:30" />
      <p>
        {breakAtPhrases(
          "朝は|軽めだったので、|昼と|夜は|ふだんどおりの|量で|ちょうどよさそうです。",
        )}
      </p>
      {entries.map((entry) => (
        <div
          class="lp-demo-entry"
          data-demo-entry={entry.key}
          data-kcal={entry.meal.totals.energyKcal}
          data-protein={entry.meal.totals.proteinG}
          data-fat={entry.meal.totals.fatG}
          data-carbohydrate={entry.meal.totals.carbohydrateG}
          data-needs-estimate={entry.kind !== "dish"}
          hidden
        >
          <AppMealCard
            meal={entry.meal}
            eatenTime={entry.eatenTime}
            {...(entry.kind === "text" ? { sentText: entry.text } : {})}
          />
          <p class="app-secondary">推定しています…</p>
        </div>
      ))}
    </div>
    <div class="lp-demo-today">
      <AppTodayIntake eaten={ochazuke.totals} />
    </div>
    <div class="lp-demo-picks">
      {entries.map((entry, index) => (
        <button type="button" data-demo-pick={entry.key} aria-pressed={index === 0}>
          {entry.kind === "photo" ? <Thumbnail meal={entry.meal} /> : null}
          {entry.label}
        </button>
      ))}
      <button type="button" data-demo-reset hidden>
        最初から
      </button>
    </div>
    <div class="lp-demo-composer">
      {entries.map((entry, index) => (
        <span data-demo-draft={entry.key} hidden={index !== 0}>
          <Draft entry={entry} />
        </span>
      ))}
      <span class="app-secondary" data-demo-placeholder hidden>
        例：昼にカレー食べた
      </span>
      <button type="button" class="lp-demo-send" data-demo-send>
        送る
      </button>
    </div>
  </div>
);

const Draft = ({ entry }: { entry: Entry }) => {
  if (entry.kind === "photo") {
    return (
      <>
        <Thumbnail meal={entry.meal} />
        写真
      </>
    );
  }
  if (entry.kind === "dish") {
    return (
      <span class="lp-demo-dish">
        {entry.meal.dish} {entry.amount}
      </span>
    );
  }
  return <>{entry.text}</>;
};

const Thumbnail = ({ meal }: { meal: MealSummary }) =>
  meal.photo === undefined ? null : <img src={meal.photo.src} alt="" width="32" height="32" />;
