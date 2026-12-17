import { addDays } from "../../domain/add-days";

export const daysFrom = (from: string, count: number): string[] =>
  Array.from({ length: count }, (_, offset) => addDays(from, offset));
