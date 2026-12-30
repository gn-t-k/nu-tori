import { AppChevron } from "./app-chevron";
import { breakAtPhrases } from "../../break-at-phrases";

export const AppPersonalNotes = () => (
  <div class="app app-screen app-timeline">
    <p class="app-bubble">{breakAtPhrases("夕飯は|コンビニが|多いんだけど|何が|いい？")}</p>
    <div class="app-remembered">
      <span>{breakAtPhrases("焼き魚と|おにぎりに、|サラダを|足すのは|どうでしょう。")}</span>
      <span class="app-remembered-note">
        <span>{breakAtPhrases("覚えました：|夕飯は|コンビニで|買う|ことが|多い")}</span>
        <AppChevron />
      </span>
    </div>
    <p class="app-secondary">覚えていること</p>
    <ul class="app-list">
      {[
        "夕飯は|コンビニで|買う|ことが|多い",
        "カフェラテは|無調整豆乳で|作る",
        "パクチーは|苦手",
      ].map((note) => (
        <li>
          <span>{breakAtPhrases(note)}</span>
          <AppChevron />
        </li>
      ))}
      <li class="app-list-add">＋ 追加</li>
    </ul>
  </div>
);
