import { AppComposerButtons } from "./app-composer-buttons";

export const AppComposer = () => (
  <div class="app-composer" aria-hidden="true">
    <AppComposerButtons />
    <span class="app-composer-field">例：昼なに食べよう？</span>
  </div>
);
