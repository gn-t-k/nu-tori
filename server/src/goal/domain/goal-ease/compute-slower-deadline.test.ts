import { expect, test } from "vitest";
import { addDays } from "../../../domain/add-days";
import { computeSlowerDeadline } from "./compute-slower-deadline";

const startedOn = "2026-10-05";
const lastDayOf = (days: number) => addDays(startedOn, days - 1);

test.for([
  { remaining: 30, slower: 60 },
  { remaining: 91, slower: 182 },
  { remaining: 92, slower: 182 },
  { remaining: 181, slower: 182 },
])("今日を入れて残り $remaining 日の期限を、$slower 日にすること", ({ remaining, slower }) => {
  expect(computeSlowerDeadline({ startedOn, deadlineOn: lastDayOf(remaining) })).toBe(
    lastDayOf(slower),
  );
});

test("残りが182日あれば、延ばせないとすること", () => {
  expect(computeSlowerDeadline({ startedOn, deadlineOn: lastDayOf(182) })).toBeUndefined();
});
