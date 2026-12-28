export const staplePortionNames = [
  "rice_in_bowl",
  "rice_on_plate",
  "boiled_udon",
  "raw_udon",
  "dried_udon",
  "boiled_soba",
  "raw_soba",
  "dried_soba",
  "boiled_ramen",
  "raw_ramen",
  "dried_ramen",
  "steamed_noodles",
  "boiled_somen",
  "dried_somen",
  "boiled_pasta",
  "raw_pasta",
  "dried_pasta",
  "sliced_bread",
] as const;

export type StaplePortionName = (typeof staplePortionNames)[number];

export type AmountChoice = { label: string; grams: number };

type StaplePortion = {
  subject: string;
  rememberedSubject: string;
  weighedState: "生" | "乾麺" | undefined;
  foodNumbers: readonly string[];
  choicesPerServing: readonly AmountChoice[];
};

const cookedRiceFoodNumbers = [
  "01085",
  "01086",
  "01087",
  "01088",
  "01089",
  "01106",
  "01107",
  "01108",
  "01109",
  "01154",
  "01155",
  "01168",
  "01183",
  "01184",
];

const noodles = (
  names: Pick<StaplePortion, "subject" | "rememberedSubject">,
  weighedState: StaplePortion["weighedState"],
  foodNumbers: readonly string[],
  [light, regular, large]: readonly [number, number, number],
): StaplePortion => ({
  ...names,
  weighedState,
  foodNumbers,
  choicesPerServing: [
    { label: "半玉", grams: light },
    { label: "1玉", grams: regular },
    { label: "大盛り", grams: large },
  ],
});

const heaps = ([light, regular, large]: readonly [number, number, number]): AmountChoice[] => [
  { label: "軽め", grams: light },
  { label: "ふつう", grams: regular },
  { label: "大盛り", grams: large },
];

const bundles = (gramsPerBundle: number): AmountChoice[] =>
  [1, 2, 3].map((count) => ({ label: `${count}束`, grams: gramsPerBundle * count }));

const udonNames = { subject: "うどん", rememberedSubject: "うどんの麺" };
const sobaNames = { subject: "そば", rememberedSubject: "そばの麺" };
const ramenNames = { subject: "麺", rememberedSubject: "ラーメンの麺" };
const somenNames = { subject: "そうめん", rememberedSubject: "そうめんの麺" };
const pastaNames = { subject: "パスタ", rememberedSubject: "パスタの麺" };

export const staplePortions: Readonly<Record<StaplePortionName, StaplePortion>> = {
  rice_in_bowl: {
    subject: "ご飯",
    rememberedSubject: "茶碗のご飯",
    weighedState: undefined,
    foodNumbers: cookedRiceFoodNumbers,
    choicesPerServing: heaps([100, 150, 200]),
  },
  rice_on_plate: {
    subject: "ご飯",
    rememberedSubject: "丼やカレーのご飯",
    weighedState: undefined,
    foodNumbers: cookedRiceFoodNumbers,
    choicesPerServing: heaps([150, 200, 300]),
  },
  boiled_udon: noodles(udonNames, undefined, ["01039", "01042"], [100, 200, 300]),
  raw_udon: noodles(udonNames, "生", ["01038", "01186"], [55, 110, 165]),
  dried_udon: noodles(udonNames, "乾麺", ["01041"], [40, 80, 120]),
  boiled_soba: noodles(sobaNames, undefined, ["01128", "01130"], [90, 180, 270]),
  raw_soba: noodles(sobaNames, "生", ["01127", "01197"], [50, 100, 150]),
  dried_soba: noodles(sobaNames, "乾麺", ["01129"], [35, 70, 105]),
  boiled_ramen: noodles(
    ramenNames,
    undefined,
    ["01048", "01051", "01053", "01055"],
    [115, 230, 345],
  ),
  raw_ramen: noodles(ramenNames, "生", ["01047", "01052", "01187"], [60, 120, 180]),
  dried_ramen: noodles(ramenNames, "乾麺", ["01050", "01054"], [45, 90, 135]),
  steamed_noodles: noodles(
    { subject: "麺", rememberedSubject: "焼きそばの麺" },
    undefined,
    ["01049", "01188"],
    [75, 150, 225],
  ),
  boiled_somen: {
    ...somenNames,
    weighedState: undefined,
    foodNumbers: ["01044", "01046"],
    choicesPerServing: bundles(135),
  },
  dried_somen: {
    ...somenNames,
    weighedState: "乾麺",
    foodNumbers: ["01043", "01045"],
    choicesPerServing: bundles(50),
  },
  boiled_pasta: {
    ...pastaNames,
    weighedState: undefined,
    foodNumbers: ["01064", "01173"],
    choicesPerServing: heaps([180, 220, 310]),
  },
  raw_pasta: {
    ...pastaNames,
    weighedState: "生",
    foodNumbers: ["01149"],
    choicesPerServing: heaps([100, 120, 170]),
  },
  dried_pasta: {
    ...pastaNames,
    weighedState: "乾麺",
    foodNumbers: ["01063"],
    choicesPerServing: heaps([80, 100, 140]),
  },
  sliced_bread: {
    subject: "食パン",
    rememberedSubject: "食パン",
    weighedState: undefined,
    foodNumbers: ["01026", "01174", "01205", "01206", "01207", "01211"],
    choicesPerServing: [
      { label: "4枚切り", grams: 100 },
      { label: "6枚切り", grams: 60 },
      { label: "8枚切り", grams: 45 },
    ],
  },
};
