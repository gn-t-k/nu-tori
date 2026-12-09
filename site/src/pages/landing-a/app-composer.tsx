export const AppComposer = () => (
  <div class="app-composer" aria-hidden="true">
    <span class="app-composer-button app-composer-camera">
      <svg width="22" height="18" viewBox="0 0 22 18">
        <path
          d="M7.5 1h7l1.6 2.4H19a2 2 0 0 1 2 2V15a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V5.4a2 2 0 0 1 2-2h2.9z"
          fill="currentColor"
        />
        <circle cx="11" cy="10" r="3.6" fill="var(--primary)" />
      </svg>
    </span>
    <span class="app-composer-button">
      <svg
        width="22"
        height="18"
        viewBox="0 0 22 18"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
      >
        <rect x="5" y="1" width="16" height="12" rx="2" />
        <path d="M1.8 5v9.2a2 2 0 0 0 2 2H17" />
        <path d="M6 12l4-4 3 3 2-2 5 4" />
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
    <span class="app-composer-field">書く</span>
  </div>
);
