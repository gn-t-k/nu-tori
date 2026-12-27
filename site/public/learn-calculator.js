const numberFrom = (input) => {
  const text = input.value.normalize("NFKC").replaceAll(",", "").trim();
  return text === "" ? Number.NaN : Number(text);
};

const approximateKcal = (kcal) => (Math.round(kcal / 10) * 10).toLocaleString("en-US");

const isWithin = (value, low, high) => value >= low && value <= high;

const kcalPerKg = 7700;

const readFormula = (calculator, field) => {
  const [age, heightCm, weightKg] = ["age", "height", "weight"].map((name) =>
    numberFrom(field(name)),
  );
  if ([age, heightCm, weightKg].some(Number.isNaN)) return "incomplete";
  if (!isWithin(age, 18, 100) || !isWithin(heightCm, 120, 220) || !isWithin(weightKg, 30, 250)) {
    return "invalid";
  }
  const isMale = field("sex").value === "male";
  const restingKcal = 10 * weightKg + 6.25 * heightCm - 5 * age + (isMale ? 5 : -161);
  const lossKcalPerDay = (weightKg * 0.005 * kcalPerKg) / 7;
  const lowestIntakeKcal = isMale ? 1500 : 1200;
  const isUnderweight = weightKg / (heightCm / 100) ** 2 < 18.5;
  const rows = [...calculator.querySelectorAll("[data-activity]")].map((row) => ({
    row,
    kcal: restingKcal * Number(row.dataset.activity),
  }));
  const longest = Math.max(...rows.map(({ kcal }) => kcal));
  for (const { row, kcal } of rows) {
    const intakeKcal = Math.max(kcal - lossKcalPerDay, lowestIntakeKcal);
    row.querySelector("[data-bar]").setAttribute("width", String((kcal / longest) * 100));
    row.querySelector("[data-expenditure]").textContent = `${approximateKcal(kcal)} kcal`;
    row.querySelector("[data-intake]").textContent = `${approximateKcal(intakeKcal)} kcal`;
    row.querySelector("[data-loss]").hidden = isUnderweight || intakeKcal >= kcal;
  }
  calculator.querySelector("[data-underweight]").hidden = !isUnderweight;
  return "answer";
};

const readRecord = (calculator, field) => {
  const [intakeKcal, firstWeekKg, thirdWeekKg] = ["intake", "first-week", "third-week"].map(
    (name) => numberFrom(field(name)),
  );
  if ([intakeKcal, firstWeekKg, thirdWeekKg].some(Number.isNaN)) return "incomplete";
  const expenditureKcal = intakeKcal + ((firstWeekKg - thirdWeekKg) * kcalPerKg) / 14;
  if (
    !isWithin(intakeKcal, 500, 8000) ||
    !isWithin(firstWeekKg, 30, 250) ||
    !isWithin(thirdWeekKg, 30, 250) ||
    !isWithin(expenditureKcal, 500, 8000)
  ) {
    return "invalid";
  }
  calculator.querySelector("[data-expenditure]").textContent =
    `約 ${approximateKcal(expenditureKcal)} kcal`;
  return "answer";
};

const readers = { formula: readFormula, record: readRecord };

for (const calculator of document.querySelectorAll("[data-calculator]")) {
  const field = (name) => calculator.querySelector(`[data-field="${name}"]`);
  const results = calculator.querySelectorAll("[data-result]");
  const update = () => {
    const outcome = readers[calculator.dataset.calculator](calculator, field);
    for (const result of results) result.hidden = result.dataset.result !== outcome;
  };
  calculator.addEventListener("input", update);
  calculator.addEventListener("focusin", ({ target }) => {
    if (target instanceof HTMLInputElement) target.select();
  });
  update();
  calculator.hidden = false;
}
