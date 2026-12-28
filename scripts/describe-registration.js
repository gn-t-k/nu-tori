"use strict";

const describeRegistration = (answer) => {
  if (answer.result === "refused") return describeRefusal(answer.failure);
  if (answer.result === "table_rejected") {
    return ["この表は入れなかった", describeRejection(answer.rejection), ...describeRejectedRows(answer.rejectedRows)].join("\n");
  }
  const outcome = answer.menu === "added" ? "表を登録した" : "前と同じ表だったので、確かめた記録だけを足した";
  return [outcome, `入れた値 ${answer.savedSizeCount}件（品と大きさの組）`, ...describeRejectedRows(answer.rejectedRows)].join("\n");
};

const describeRefusal = (failure) => `何も保存していない。${REFUSALS.get(failure.reason)?.(failure) ?? failure.reason}`;

const REFUSALS = new Map([
  ["stopped", () => "店かドメインか全体が止まっている"],
  ["unofficial_redirect", ({ location }) => `公式のドメインの外へ転送された: ${location}`],
  ["robots_disallowed", ({ host }) => `${host} の robots.txt が断っている`],
  ["robots_unreachable", ({ host }) => `${host} の robots.txt を読めなかった`],
  ["source_error", ({ cause }) => `サイトから取れなかった: ${SOURCE_ERRORS.get(cause.type)?.(cause) ?? cause.type}`],
  ["unreadable", () => "文字を読めない表だった（画像だけの PDF など）"],
  ["content_changed", () => "表が変わった。read-source からやり直す"],
  ["retracted", () => "取り消した表と、中身も読み取った行も同じ。行を読み直してから登録する。取り消しのほうが間違いなら、erase、resume shop、register の順に打つ"],
  ["name_of_another_shop", ({ names }) => `ほかの店の名前になっている: ${names.join("、")}`],
]);

const SOURCE_ERRORS = new Map([
  ["status", ({ status }) => `${status} が返った`],
  ["network", () => "つながらない"],
  ["timeout", () => "時間内に終わらない"],
  ["too_large", () => "大きすぎる"],
  ["too_many_redirects", () => "転送が多すぎる"],
  ["source_reader", () => "サイトを取って読む Worker が落ちた"],
]);

const describeRejection = (rejection) => REJECTIONS.get(rejection.reason)?.(rejection) ?? rejection.reason;

const REJECTIONS = new Map([
  ["outdated", ({ latestDate }) => `表の日付（${latestDate}）が古すぎる`],
  ["too_many_rejected_rows", ({ rejectedCount, rowCount }) => `落ちた行が多すぎる（${rowCount}行のうち${rejectedCount}行）`],
  ["energy_mismatch", ({ mismatchedCount, rowCount }) => `PFC から計算した kcal と合わない行が多い（${rowCount}行のうち${mismatchedCount}行）`],
]);

const describeRejectedRows = (rows) =>
  rows.length === 0
    ? []
    : [`落とした行 ${rows.length}件:`, ...rows.map(({ name, size, reason }) => `  ${[name, size].filter(Boolean).join(" ")}: ${ROW_REASONS.get(reason) ?? reason}`)];

const ROW_REASONS = new Map([
  ["unsafe_text", "品名などが空か、長すぎるか、URL か見えない文字を含む"],
  ["negative_value", "負の値がある（増減の行など）"],
  ["conflicting_values", "同じ品と大きさで、違う値の行がある"],
  ["numbers_not_on_line", "元の表の1行に、この値が並んでいない"],
  ["name_not_on_line", "値のある行に、この品名が無い"],
  ["size_not_on_line", "値のある行に、この大きさが無い"],
  ["size_omitted", "元の表には大きさがあるのに、書かれていない"],
  ["line_of_another_item", "別の品の行の値になっている"],
  ["macronutrients_partly_omitted", "PFC の一部だけが抜けている"],
  ["macronutrients_omitted", "元の表には PFC があるのに、書かれていない"],
  ["energy_not_labeled", "kcal が、熱量の列の値ではない"],
  ["section_not_in_table", "この欄が、元の表に書かれていない"],
  ["nutrient_not_in_table", "ほかの栄養の名前が、元の表に書かれていない"],
]);

module.exports = { describeRefusal, describeRegistration };
