"use strict";

const describeRetraction = (answer, isDryRun) => {
  if (answer.result === "unknown_shop") return "登録の無い名前。綴りを確かめて";
  if (answer.result === "no_menu") return "取り消す表が無い";
  const { retracted, next } = answer;
  return [
    isDryRun ? "何も変えていない（--dry-run）" : "表を取り消した",
    `取り消す表: ${describeMenu(retracted)}`,
    next === null ? "代わりに返る表は無い。登録し直すまで、値を返さない" : `代わりに返る表（期限切れとして返す）: ${describeMenu(next)}`,
  ].join("\n");
};

const describeMenu = ({ registeredAt, checkedAt, itemCount }) => `${toDay(registeredAt)} に登録、${toDay(checkedAt)} に最後に確かめた、${itemCount}品`;

const toDay = (time) => new Date(time).toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });

module.exports = { describeRetraction };
