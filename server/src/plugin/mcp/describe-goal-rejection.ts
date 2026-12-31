import { match } from "ts-pattern";
import type { GoalSetupRequestRejectionReason } from "../../goal/domain/goal-setup-request-rejected-error";
import { bodyDataRangeRules } from "./body-data-schema";
import { deadlineRules } from "./deadline-schema";

export const describeGoalRejection = (reason: GoalSetupRequestRejectionReason): string =>
  match(reason)
    .with(
      "weight_record_missing",
      () =>
        "使う人の今日までの体重の記録が無いので、目標案を出せない。先に show_weight_input か record_weight で今の体重を記録する。",
    )
    .with(
      "body_data_missing",
      () =>
        "消費カロリーを記録から計算できないので、体の情報が要る。性別・身長・歳・ふだんの動き（ほぼ座り仕事、立ち仕事が多い、よく動く）を使う人に尋ね、bodyData に付けてもう一度送る。計算に使うだけで保存しないことも伝える。",
    )
    .with("body_data_out_of_range", () => `bodyData が範囲の外。${bodyDataRangeRules}`)
    .with("deadline_out_of_range", () => deadlineRules)
    .with("invalid_time_zone", () => {
      throw new Error("サーバーが決めたタイムゾーンを、目標の設定が断った");
    })
    .exhaustive();
