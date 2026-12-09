const pressOnly = (buttons, pressed) => {
  for (const button of buttons) {
    button.setAttribute("aria-pressed", String(button === pressed));
  }
};

for (const picker of document.querySelectorAll("[data-meal-picker]")) {
  const buttons = picker.querySelectorAll("[data-meal-key]");
  for (const button of buttons) {
    button.addEventListener("click", () => {
      pressOnly(buttons, button);
      for (const panel of picker.querySelectorAll("[data-meal-panel]")) {
        panel.hidden = panel.dataset.mealPanel !== button.dataset.mealKey;
      }
    });
  }
}
