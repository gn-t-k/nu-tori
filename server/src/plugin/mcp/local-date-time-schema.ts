import { match } from "ts-pattern";
import { z } from "zod";
import type { RecordedAtProblem } from "../domain/resolve-recorded-at";

// 日時の形と範囲は、直し方を返せるようドメイン層で確かめる
export const localDateTimeSchema = z.string().optional();

export const localDateTimeRules =
  "使う人の現地の日時を、2026-12-30T08:15 の形で書く。Z や +09:00 は付けず、UTC にも直さない（時差は nu-tori が計算する）";

export const describeRecordedAtProblem = (problem: RecordedAtProblem): string =>
  match(problem)
    .with({ type: "unacceptable" }, () => `${localDateTimeRules}。`)
    .with(
      { type: "in_future" },
      ({ localNow }) =>
        `今（${localNow}）より先になっている。年と日付を確かめて、今までの日時を書く。今のことなら省く。`,
    )
    .exhaustive();
