// 掲載用の見出しの字。Mac とクラウドのどちらで回しても同じ絵になるよう、版を決めた Noto Sans JP（SIL OFL 1.1）を使う
export const downloadListingFontCss = async (): Promise<string> =>
  (await Promise.all(faces.map(downloadFace))).join("");

const faces = [
  { weight: 700, file: "-F6jfjtqLzI2JPCgQBnw7HFyzSD-AsregP8VFPYk75s.ttf" },
  { weight: 900, file: "-F6jfjtqLzI2JPCgQBnw7HFyzSD-AsregP8VFLgk75s.ttf" },
];

const downloadFace = async ({ weight, file }: (typeof faces)[number]) => {
  const response = await fetch(`https://fonts.gstatic.com/s/notosansjp/v57/${file}`);
  if (!response.ok) {
    throw new Error(`見出しの字（Noto Sans JP ${weight}）を落とせない: ${response.status}`);
  }
  const base64 = Buffer.from(await response.arrayBuffer()).toString("base64");
  return `@font-face { font-family: "Listing"; font-weight: ${weight}; src: url(data:font/ttf;base64,${base64}); }`;
};
