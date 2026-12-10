import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { addDays } from "../../../domain/add-days";
import { getAccountDurableObject } from "../../../durable-object/get-account-durable-object";

export const placeFreeTrialLastDay = (accountId: string, lastDay: string) =>
  runInDurableObject(getAccountDurableObject(env, accountId), (_, state) => {
    state.storage.sql.exec("UPDATE first_sign_ins SET started_on = ?", addDays(lastDay, -29));
  });
