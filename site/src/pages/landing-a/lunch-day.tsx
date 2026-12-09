import { AppMealCard } from "./app-meal-card";
import type { ExamplePhotoMeal } from "./example-photo-meals";
import { breakAtPhrases } from "./break-at-phrases";

// App スイッチャーで払って閉じると写真を送るのが止まる（次に開いたときに送り直す）ので、閉じても送り続けるとは書かない
export const LunchDay = ({ meal }: { meal: ExamplePhotoMeal }) => (
  <ol class="lp-day">
    <li>
      <span class="lp-day-time">12:30</span>
      <b>{breakAtPhrases("料理が|来たので、|1枚|撮って|閉じる")}</b>
      <span>{breakAtPhrases("写真は|アプリが|受け取って|おきます。")}</span>
    </li>
    <li>
      <span class="lp-day-time">12:31</span>
      <b>{breakAtPhrases("すぐ|食べはじめる")}</b>
      <span>
        {breakAtPhrases(
          "お店は|インターネットに|つながりません。|写真は iPhone\u00a0の|中で|待ちます。",
        )}
      </span>
    </li>
    <li>
      <span class="lp-day-time">13:10</span>
      <b>{breakAtPhrases("店を|出る")}</b>
      <span>
        {breakAtPhrases("つながったので、|写真を|送って、|料理と|材料と|量を|読みます。")}
      </span>
    </li>
    <li>
      <span class="lp-day-time">15:00</span>
      <b>{breakAtPhrases("ふと|開く")}</b>
      <span>{breakAtPhrases("もう|数えてあります。|違っていたら、|ここで|直せます。")}</span>
      <div class="lp-day-card" aria-hidden="true">
        <AppMealCard entry={{ kind: "photo", meal }} />
      </div>
    </li>
  </ol>
);
