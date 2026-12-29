export const AppMealCorrection = ({ text, dish }: { text: string; dish: string }) => (
  <div class="app-correction">
    <p class="app-bubble app-bubble-own">{text}</p>
    <div class="app-correction-reply">
      <span>12:30 の{dish}を半分に直しました。</span>
      <span class="app-secondary">{dish} 1皿 → 0.5皿</span>
      <b class="app-text-button">元に戻す</b>
    </div>
  </div>
);
