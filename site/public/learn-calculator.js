const numberFrom = (input) => {
  const text = input.value.normalize("NFKC").replaceAll(",", "").trim();
  return text === "" ? Number.NaN : Number(text);
};

const approximateKcal = (kcal) => (Math.round(kcal / 10) * 10).toLocaleString("en-US");

const isWithin = (value, low, high) => value >= low && value <= high;

const kcalPerKg = 7700;

const underweightBmi = 18.5;

const isUnderweight = (weightKg, heightCm) => weightKg / (heightCm / 100) ** 2 < underweightBmi;

const intakeForLoss = ({ expenditureKcal, weightKg, isMale }) =>
  Math.max(expenditureKcal - (weightKg * 0.005 * kcalPerKg) / 7, isMale ? 1500 : 1200);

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
  const underweight = isUnderweight(weightKg, heightCm);
  const rows = [...calculator.querySelectorAll("[data-activity]")].map((row) => ({
    row,
    kcal: restingKcal * Number(row.dataset.activity),
  }));
  const longest = Math.max(...rows.map(({ kcal }) => kcal));
  for (const { row, kcal } of rows) {
    const intakeKcal = intakeForLoss({ expenditureKcal: kcal, weightKg, isMale });
    row.querySelector("[data-bar]").setAttribute("width", String((kcal / longest) * 100));
    row.querySelector("[data-expenditure]").textContent = `${approximateKcal(kcal)} kcal`;
    row.querySelector("[data-intake]").textContent = `${approximateKcal(intakeKcal)} kcal`;
    row.querySelector("[data-loss]").hidden = underweight || intakeKcal >= kcal;
  }
  calculator.querySelector("[data-underweight]").hidden = !underweight;
  return "answer";
};

const readRecord = (calculator, field) => {
  const [heightCm, intakeKcal, firstWeekKg, thirdWeekKg] = [
    "height",
    "intake",
    "first-week",
    "third-week",
  ].map((name) => numberFrom(field(name)));
  if ([heightCm, intakeKcal, firstWeekKg, thirdWeekKg].some(Number.isNaN)) return "incomplete";
  const expenditureKcal = intakeKcal + ((firstWeekKg - thirdWeekKg) * kcalPerKg) / 14;
  if (
    !isWithin(heightCm, 120, 220) ||
    !isWithin(intakeKcal, 500, 8000) ||
    !isWithin(firstWeekKg, 30, 250) ||
    !isWithin(thirdWeekKg, 30, 250) ||
    !isWithin(expenditureKcal, 500, 8000)
  ) {
    return "invalid";
  }
  calculator.querySelector("[data-expenditure]").textContent =
    `約 ${approximateKcal(expenditureKcal)} kcal`;
  const intakeForLossKcal = intakeForLoss({
    expenditureKcal,
    weightKg: thirdWeekKg,
    isMale: field("sex").value === "male",
  });
  calculator.querySelector("[data-intake]").textContent =
    `約 ${approximateKcal(intakeForLossKcal)} kcal`;
  const hasLossGuide = !isUnderweight(thirdWeekKg, heightCm) && intakeForLossKcal < expenditureKcal;
  calculator.querySelector("[data-loss]").hidden = !hasLossGuide;
  calculator.querySelector("[data-no-loss]").hidden = hasLossGuide;
  return "answer";
};

const readers = { formula: readFormula, record: readRecord };

const calculators = [...document.querySelectorAll("[data-calculator]")];

const sharedFields = ["sex", "height"];

const update = () => {
  for (const calculator of calculators) {
    const field = (name) => calculator.querySelector(`[data-field="${name}"]`);
    const outcome = readers[calculator.dataset.calculator](calculator, field);
    for (const result of calculator.querySelectorAll("[data-result]")) {
      result.hidden = result.dataset.result !== outcome;
    }
  }
};

for (const calculator of calculators) {
  calculator.addEventListener("input", ({ target }) => {
    if (sharedFields.includes(target.dataset.field)) {
      for (const other of document.querySelectorAll(`[data-field="${target.dataset.field}"]`)) {
        if (other !== target) other.value = target.value;
      }
    }
    update();
  });
  calculator.addEventListener("focusin", ({ target }) => {
    if (target instanceof HTMLInputElement) target.select();
  });
  calculator.hidden = false;
}
update();
