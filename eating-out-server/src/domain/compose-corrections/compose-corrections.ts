import type { JudgedRow, RowRejectionReason } from "../check-menu-rows";
import { toMaterial } from "../to-material";

export const composeCorrections = (
  rejectedRows: readonly (JudgedRow & { page: number; reason: RowRejectionReason })[],
  missingLines: readonly { page: number; line: string }[],
): string | undefined => {
  const parts = [
    ...(rejectedRows.length === 0
      ? []
      : [
          "次の行は、元のページと合わなかった。合う形に書き直せる行だけを書く。",
          ...rejectedRows.map(
            ({ page, row, reason }) =>
              `- ${wrap(page, JSON.stringify({ section: row.section, name: row.name, size: row.size, kcal: row.kcal, p: row.protein, f: row.fat, c: row.carbohydrate, salt: row.salt }))}: ${hints[reason]}`,
          ),
        ]),
    ...(missingLines.length === 0
      ? []
      : [
          "元のページの次の行に、まだ書いていない値がある。大きさや温・冷ごとに kcal が並ぶ行は、大きさを書き分けて全部の値を書く。同じように漏れている品も合わせて書く。",
          ...missingLines.map(({ page, line }) => `- ${wrap(page, line)}`),
        ]),
  ];
  return parts.length === 0
    ? undefined
    : [...parts, "ほかの行は、もう書かない。書く行が無ければ、rows を空にする。"].join("\n");
};

const wrap = (page: number, text: string): string =>
  `<page number="${page}">${toMaterial(text)}</page>`;

const notLabeled = "この値が、この栄養の値として書かれていない。値と栄養の組を見直す";
const wrongSection = "表に書かれた区分だけを書き、分からなければ空にする";
const hints: Record<RowRejectionReason, string> = {
  conflicting_values: "同じ品と大きさで、値の違う行がある。大きさか区分を書き分ける",
  numbers_not_on_line: "この値の組が、この品の値として書かれていない",
  name_not_on_line: "品名が、値のそばに元の書き方で書かれていない",
  size_not_on_line:
    "この値が、この大きさの値として書かれていない。値が大きさごとに分かれていなければ、大きさを空にして1行だけ書く",
  size_omitted:
    "大きさが書かれているのに空になっている。温・冷のように kcal が2つ以上並ぶ行は、列の見出しを大きさにして、1つずつ全部書く",
  line_of_another_item: "この値は、別の品のもの",
  macronutrients_partly_omitted: "書かれている栄養の一部が空になっている",
  macronutrients_omitted: "書かれている栄養が空になっている",
  energy_not_labeled: notLabeled,
  amount_per_100: "100g あたりの値は書かない",
  protein_not_labeled: notLabeled,
  fat_not_labeled: notLabeled,
  carbohydrate_not_labeled: notLabeled,
  salt_not_labeled: notLabeled,
  section_not_in_table: wrongSection,
  section_of_another_row: wrongSection,
  nutrient_not_labeled: notLabeled,
  unit_different: "単位が違う",
  energy_mismatch:
    "kcal が、たんぱく質・脂質・炭水化物から計算した値と合わない。読み違えた値を直す",
  unsafe_text: "品名・大きさ・区分は、元の短い文字のまま書く",
  negative_value: "増減分の値は書かない",
};
