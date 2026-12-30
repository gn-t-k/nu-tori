import { AppChevron } from "./app-chevron";

export const AppPersonalNotes = () => (
  <div class="app-timeline">
    <p class="app-bubble app-bubble-own">夕飯はコンビニが多いんだけど何がいい?</p>
    <div class="app-remembered">
      <span>焼き魚とおにぎりに、サラダを足すのはどうでしょう。</span>
      <span class="app-remembered-note">
        覚えました：夕飯はコンビニで買うことが多い
        <AppChevron />
      </span>
    </div>
    <p class="app-list-head">覚えていること</p>
    <ul class="app-list">
      {["夕飯はコンビニで買うことが多い", "カフェラテは無調整豆乳で作る", "パクチーは苦手"].map(
        (note) => (
          <li class="app-list-row">
            <span>{note}</span>
            <AppChevron />
          </li>
        ),
      )}
      <li class="app-list-row app-editable">＋ 追加</li>
    </ul>
  </div>
);
