const numberFrom = (input) => {
  const text = input.value.normalize("NFKC").replaceAll(",", "").trim();
  return text === "" ? Number.NaN : Number(text);
};

const approximateKcal = (kcal) => (Math.round(kcal / 10) * 10).toLocaleString("en-US");

const isWithin = (value, low, high) => value >= low && value <= high;

const calculators = {
  formula: (field) => {
    const [age, heightCm, weightKg] = ["age", "height", "weight"].map((name) =>
      numberFrom(field(name)),
    );
    if ([age, heightCm, weightKg].some(Number.isNaN)) return "incomplete";
    if (!isWithin(age, 18, 100) || !isWithin(heightCm, 120, 220) || !isWithin(weightKg, 30, 250)) {
      return "invalid";
    }
    const restingKcal =
      10 * weightKg + 6.25 * heightCm - 5 * age + (field("sex").value === "male" ? 5 : -161);
    const [lowest, highest] = field("activity").value.split("-").map(Number);
    return `約 ${approximateKcal(restingKcal * lowest)}〜${approximateKcal(restingKcal * highest)} kcal`;
  },
  record: (field) => {
    const [intakeKcal, firstWeekKg, thirdWeekKg] = ["intake", "first-week", "third-week"].map(
      (name) => numberFrom(field(name)),
    );
    if ([intakeKcal, firstWeekKg, thirdWeekKg].some(Number.isNaN)) return "incomplete";
    const expenditureKcal = intakeKcal + ((firstWeekKg - thirdWeekKg) * 7700) / 14;
    if (
      !isWithin(intakeKcal, 500, 8000) ||
      !isWithin(firstWeekKg, 30, 250) ||
      !isWithin(thirdWeekKg, 30, 250) ||
      !isWithin(expenditureKcal, 500, 8000)
    ) {
      return "invalid";
    }
    return `約 ${approximateKcal(expenditureKcal)} kcal`;
  },
};

for (const calculator of document.querySelectorAll("[data-calculator]")) {
  const field = (name) => calculator.querySelector(`[data-field="${name}"]`);
  const messages = calculator.querySelectorAll("[data-result]");
  const value = calculator.querySelector("[data-value]");
  const update = () => {
    const outcome = calculators[calculator.dataset.calculator](field);
    const shown = outcome === "incomplete" || outcome === "invalid" ? outcome : "answer";
    for (const message of messages) message.hidden = message.dataset.result !== shown;
    value.textContent = shown === "answer" ? outcome : "";
  };
  calculator.addEventListener("input", update);
  update();
  calculator.hidden = false;
}
