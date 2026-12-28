"use strict";

const describeShopStatuses = (shops, env) =>
  [
    `表を登録した店 ${shops.length}件（期限切れ ${shops.filter(({ isStale }) => isStale).length}件、取り消した ${shops.filter(({ isRetracted }) => isRetracted).length}件、読み直しが要る ${shops.filter(({ needsReading }) => needsReading).length}件）`,
    ...shops.flatMap((status) => [describeShopStatus(status), ...(status.needsReading ? [`  ${writeReadSourceCommand(status, env)}`] : [])]),
  ].join("\n");

const describeShopStatus = ({ shop, checkedAt, isStale, isStopped, isRetracted, needsReading, failureReason }) => {
  return [
    `${shop}: ${describeCheckedDay(checkedAt)}`,
    ...(isRetracted ? ["取り消した"] : []),
    ...(isStopped ? ["止めている"] : []),
    ...(isStale ? ["期限切れ"] : []),
    ...(needsReading ? ["読み直しが要る"] : []),
    ...(failureReason === null ? [] : [`確かめ直せていない理由: ${FAILURES.get(failureReason) ?? failureReason}`]),
  ].join("、");
};

const describeCheckedDay = (checkedAt) =>
  checkedAt === null ? "返す表が無い" : `最後に確かめた日 ${new Date(checkedAt).toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" })}`;

const writeReadSourceCommand = ({ shop, domains, url }, env) =>
  ["scripts/eating-out read-source", quote(shop), ...domains.flatMap((domain) => ["--domain", quote(domain)]), "--url", quote(url), "--env", env].join(" ");

const quote = (text) => `'${text.replaceAll("'", String.raw`'\''`)}'`;

const FAILURES = new Map([
  ["value_rejected", "登録し直そうとした表が、値の検査に落ちた"],
  ["content_changed", "表の中身が変わった"],
  ["robots_disallowed", "robots.txt が断っている（値は返していない）"],
  ["robots_unreachable", "robots.txt を読めなかった"],
  ["unofficial_redirect", "公式のドメインの外へ転送された"],
  ["source_error", "サイトから取れなかった"],
  ["unreadable", "文字を読めない表だった"],
  ["interrupted", "続けて途中で切れた"],
]);

module.exports = { describeShopStatuses };
