import { z } from "zod";

// 日時の形と範囲は、直し方を返せるようドメイン層で確かめる
export const localDateTimeSchema = z.string().optional();

export const localDateTimeRules =
  "使う人の現地の日時を、2026-12-30T08:15 の形で書く。Z や +09:00 は付けず、UTC にも直さない（時差は nu-tori が計算する）";
