export const AppComposer = () => (
  <div class="app-composer" aria-hidden="true">
    <span class="app-composer-button app-composer-add">
      <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="2">
        <path d="M10 2v16M2 10h16" stroke-linecap="round" />
      </svg>
    </span>
    <span class="app-composer-button">
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
      >
        <rect x="1" y="1" width="18" height="18" rx="5" />
        <path d="M5.5 8a5 5 0 0 1 9 0" />
        <path d="M10 9l1.8-3" stroke-linecap="round" />
      </svg>
    </span>
    <span class="app-composer-field">例：昼なに食べよう？</span>
  </div>
);
