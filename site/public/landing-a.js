const moveMilliseconds = 500;
const easeOut = getComputedStyle(document.documentElement).getPropertyValue("--ease-out");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const pressOnly = (buttons, pressed) => {
  for (const button of buttons) {
    button.setAttribute("aria-pressed", String(button === pressed));
  }
};

const amount = (text) => Number(text.replace(/[^\d.]/g, ""));

const rollText = (element, from, to) => {
  element.dataset.roll = amount(to) > amount(from) ? "up" : "down";
  element.replaceChildren(
    ...[...to].map((character, index) => {
      const leaving = from.at(index - to.length) ?? "";
      if (leaving === character) return character;
      const digit = document.createElement("span");
      const entering = document.createElement("span");
      digit.className = "lp-digit";
      digit.dataset.leaving = leaving;
      entering.textContent = character;
      digit.append(entering);
      return digit;
    }),
  );
};

const slideContents = (scroller, change) => {
  const top = () => scroller.firstElementChild.getBoundingClientRect().top;
  const topBefore = top();
  for (const child of scroller.children) {
    for (const animation of child.getAnimations()) {
      if (animation.id === "slide") animation.cancel();
    }
  }
  change();
  scroller.scrollTop = scroller.scrollHeight;
  const distance = topBefore - top();
  if (reducedMotion.matches || Math.abs(distance) < 1) return;
  for (const child of scroller.children) {
    child.animate([{ transform: `translateY(${distance}px)` }, { transform: "none" }], {
      id: "slide",
      duration: moveMilliseconds,
      easing: easeOut,
    });
  }
};

const switchBreakdown = (shown, next) => {
  const bars = next.querySelectorAll("rect");
  const texts = next.querySelectorAll("[data-roll]");
  const widthsBefore = [...shown.querySelectorAll("rect")].map(
    (bar) => bar.getBoundingClientRect().width,
  );
  const textsBefore = [...shown.querySelectorAll("[data-roll]")].map((text) => text.textContent);
  shown.hidden = true;
  next.hidden = false;
  bars.forEach((bar, index) => {
    for (const animation of bar.getAnimations()) animation.cancel();
    const scale = widthsBefore[index] / bar.getBoundingClientRect().width;
    bar.animate([{ transform: `scaleX(${scale})` }, { transform: "none" }], {
      duration: moveMilliseconds,
      easing: easeOut,
    });
  });
  texts.forEach((text, index) => {
    rollText(text, textsBefore[index], text.textContent);
  });
};

for (const picker of document.querySelectorAll("[data-meal-picker]")) {
  const buttons = picker.querySelectorAll("[data-meal-key]");
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const panels = [...picker.querySelectorAll("[data-meal-panel]")];
      const shown = panels.find((panel) => !panel.hidden);
      const next = panels.find((panel) => panel.dataset.mealPanel === button.dataset.mealKey);
      if (next === shown) return;
      pressOnly(buttons, button);
      switchBreakdown(shown, next);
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
    const leftText = Math.round(leftKcal).toLocaleString("en-US");
    if (leftText !== left.textContent) rollText(left, left.textContent, leftText);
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
    if (entry.dataset.needsEstimate === "true") {
      const timer = setTimeout(() => {
        estimating = undefined;
        slideContents(log, render);
      }, estimateMilliseconds);
      estimating = { entry, timer };
    }
    slideContents(log, () => {
      log.append(entry);
      entry.hidden = false;
      pickNext();
      render();
    });
  });

  resetButton.addEventListener("click", () => {
    clearTimeout(estimating?.timer);
    estimating = undefined;
    for (const entry of entries) entry.hidden = true;
    pickNext();
    render();
    log.scrollTop = log.scrollHeight;
    log.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: easeOut });
  });
}
