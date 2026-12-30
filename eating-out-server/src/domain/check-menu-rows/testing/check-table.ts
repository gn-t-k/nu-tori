import { R } from "@praha/byethrow";
import { readHtmlPages } from "../../../../source-worker/read-html-pages";
import type { MenuRow, NonEmpty } from "../../menu-row";
import type { SourceCell, SourcePage } from "../../source-page";
import { toSourceLines } from "../../to-source-lines";
import { checkMenuRows, type MenuCheck } from "../index";
import { cell } from "./create-sample-table";

export const createRow = (values: Partial<MenuRow>): MenuRow => ({
  section: null,
  name: "見本丼",
  size: null,
  kcal: 0,
  protein: null,
  fat: null,
  carbohydrate: null,
  salt: null,
  others: [],
  ...values,
});

export const table = (...lines: readonly (readonly string[])[]): string =>
  `<table>${lines.map((texts) => `<tr>${texts.map((text) => `<td>${text}</td>`).join("")}</tr>`).join("")}</table>`;

export const lineOf = (texts: readonly string[], line: number): SourceCell[] =>
  texts.flatMap((text, column) => (text === "" ? [] : [cell(text, column, line)]));

export const checkTable = (source: string | SourcePage[], rows: NonEmpty<MenuRow>): MenuCheck =>
  checkMenuRows(
    rows,
    toSourceLines(typeof source === "string" ? readHtml(source) : source),
    new Date("2026-12-28T00:00:00Z"),
  );

export const listReasons = (source: string | SourcePage[], rows: NonEmpty<MenuRow>): string[] =>
  checkTable(source, rows).rejectedRows.map(({ reason }) => reason);

export const readHtml = (html: string): SourcePage[] => {
  const pages = readHtmlPages(html);
  if (R.isFailure(pages)) throw new Error("見本の HTML を読めない");
  return pages.value;
};
