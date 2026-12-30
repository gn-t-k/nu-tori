"use strict";

const describeAiSpending = ({ research, searches, identification }) =>
  [
    "今月の AI の費用",
    `  新しい店を調べる: ${describeResearch(research.first)}`,
    `  値のある店を調べ直す: ${describeResearch(research.again)}`,
    `  店を見分ける: ${writeDollars(identification.dollars)}（上限は回数で決まる。今日 ${identification.callsToday}回、上限 1日${identification.callsPerDay}回）`,
    `今日調べ始めた店: ${searches.today}店（上限 1日${searches.perDay}店）`,
  ].join("\n");

const describeResearch = ({ dollars, dollarsPerMonth }) => `${writeDollars(dollars)}（上限 ${dollarsPerMonth}ドル）`;

const writeDollars = (dollars) => `${dollars.toFixed(3)}ドル`;

module.exports = { describeAiSpending };
