// Mac とクラウドのどちらで回しても同じ絵になるよう、版を決めた LINE Seed JP と Inter（どちらも SIL OFL 1.1）を使う
export const downloadListingFontCss = async (): Promise<string> =>
  (await Promise.all(faces.map(downloadFace))).join("");

const faces = [
  {
    family: "Listing",
    weight: 700,
    file: "lineseedjp/v6/MwQubh7r89it6QsEXfZb-jMnMbRurQ.ttf",
  },
  {
    family: "Listing",
    weight: 800,
    file: "lineseedjp/v6/MwQubh7r89it6QsEXfZb-jMnLbdurQ.ttf",
  },
  {
    family: "MealTime",
    weight: 400,
    file: "inter/v21/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuLyfMZg.ttf",
  },
];

const downloadFace = async ({ family, weight, file }: (typeof faces)[number]) => {
  const response = await fetch(`https://fonts.gstatic.com/s/${file}`);
  if (!response.ok) {
    throw new Error(`掲載用の字（${family} ${weight}）を落とせない: ${response.status}`);
  }
  const base64 = Buffer.from(await response.arrayBuffer()).toString("base64");
  return `@font-face { font-family: "${family}"; font-weight: ${weight}; src: url(data:font/ttf;base64,${base64}); }`;
};
