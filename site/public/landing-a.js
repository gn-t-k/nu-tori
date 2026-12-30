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

for (const demo of document.querySelectorAll("[data-demo]")) {
  const estimateMilliseconds = 1100;
  const guideKcal = Number(demo.dataset.guideKcal);
  const percentOfGuide = (kcal) => `${(kcal / guideKcal) * 100}%`;
  const log = demo.querySelector("[data-demo-log]");
  const left = demo.querySelector("[data-demo-left]");
  const placeholder = demo.querySelector("[data-demo-placeholder]");
  const sendButton = demo.querySelector("[data-demo-send]");
  const resetButton = demo.querySelector("[data-demo-reset]");
  const picks = [...demo.querySelectorAll("[data-demo-pick]")];
  const drafts = [...demo.querySelectorAll("[data-demo-draft]")];
  const entries = [...demo.querySelectorAll("[data-demo-entry]")];
  const bars = [...demo.querySelectorAll("[data-nutrient]")];
  const barsAtStart = bars.map((bar) => Number(bar.dataset.kcal));

  let picked = picks[0].dataset.demoPick;
  let estimating;

  const recorded = () => entries.filter((entry) => !entry.hidden && entry !== estimating?.entry);
  const sum = (key) => recorded().reduce((total, entry) => total + Number(entry.dataset[key]), 0);

  const render = () => {
    const sent = new Set(entries.filter((entry) => !entry.hidden).map((e) => e.dataset.demoEntry));
    const canSend = estimating === undefined && picked !== undefined;
    const leftKcal = Number(demo.dataset.guideKcal) - Number(demo.dataset.eatenKcal) - sum("kcal");
    left.textContent = Math.round(leftKcal).toLocaleString("en-US");
    let x = 0;
    bars.forEach((bar, index) => {
      const width = barsAtStart[index] + sum(bar.dataset.nutrient);
      bar.setAttribute("x", percentOfGuide(x));
      bar.setAttribute("width", percentOfGuide(width));
      x += width;
    });
    pressOnly(
      picks,
      picks.find((pick) => pick.dataset.demoPick === picked),
    );
    for (const pick of picks) {
      pick.disabled = estimating !== undefined || sent.has(pick.dataset.demoPick);
    }
    for (const draft of drafts) {
      draft.hidden = !canSend || draft.dataset.demoDraft !== picked;
    }
    placeholder.hidden = canSend;
    sendButton.disabled = !canSend;
    resetButton.hidden = sent.size === 0 || estimating !== undefined;
    for (const entry of entries) {
      entry.toggleAttribute("data-estimating", entry === estimating?.entry);
    }
    log.scrollTop = log.scrollHeight;
  };

  const pickNext = () => {
    picked = entries.find((entry) => entry.hidden)?.dataset.demoEntry;
  };

  for (const pick of picks) {
    pick.addEventListener("click", () => {
      picked = pick.dataset.demoPick;
      render();
    });
  }

  sendButton.addEventListener("click", () => {
    const entry = entries.find(({ dataset }) => dataset.demoEntry === picked);
    log.append(entry);
    entry.hidden = false;
    pickNext();
    if (entry.dataset.needsEstimate === "true") {
      const timer = setTimeout(() => {
        estimating = undefined;
        render();
      }, estimateMilliseconds);
      estimating = { entry, timer };
    }
    render();
  });

  resetButton.addEventListener("click", () => {
    clearTimeout(estimating?.timer);
    estimating = undefined;
    for (const entry of entries) entry.hidden = true;
    pickNext();
    render();
  });
}
