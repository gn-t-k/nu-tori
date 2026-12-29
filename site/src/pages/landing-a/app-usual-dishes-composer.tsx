import { AppComposerButtons } from "./app-composer-buttons";

export const AppUsualDishesComposer = () => (
  <div class="app-usual-dishes" role="img" aria-label="いつもの料理の候補から親子丼を選んだ入力欄">
    <div class="app-usual-dishes-chips">
      {[
        ["カレーライス", "1皿"],
        ["おにぎり", "2個"],
        ["ぎょうざ", "6個"],
      ].map(([dish, amount]) => (
        <span>
          {dish} <span class="app-secondary">{amount}</span>
        </span>
      ))}
    </div>
    <div class="app-usual-dishes-row">
      <AppComposerButtons />
      <div class="app-usual-dishes-field">
        <span class="app-usual-dishes-picked">
          親子丼 1杯
          <svg viewBox="0 0 16 16">
            <circle cx="8" cy="8" r="8" />
            <path d="M5 5l6 6M11 5l-6 6" />
          </svg>
        </span>
        <span class="app-usual-dishes-placeholder">例：昼にカレー食べた</span>
        <span class="app-usual-dishes-send">
          <svg viewBox="0 0 20 20">
            <path d="M10 16V4M5 9l5-5 5 5" />
          </svg>
        </span>
      </div>
    </div>
  </div>
);
