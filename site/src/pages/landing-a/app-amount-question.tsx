export const AppAmountQuestion = () => (
  <div class="app-amount" aria-hidden="true">
    <span>ご飯の量は？</span>
    <span class="app-secondary">今は 200 g で見積もり</span>
    <div class="app-amount-choices">
      {[
        ["軽め", 150],
        ["ふつう", 200],
        ["大盛り", 300],
      ].map(([label, grams]) => (
        <span>
          {label}
          <small>{grams} g</small>
        </span>
      ))}
    </div>
  </div>
);
