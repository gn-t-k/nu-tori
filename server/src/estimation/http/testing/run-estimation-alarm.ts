import { runDurableObjectAlarm } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { getAccountDurableObject } from "../../../durable-object/get-account-durable-object";

export const runEstimationAlarm = (accountId: string) =>
  runDurableObjectAlarm(getAccountDurableObject(env, accountId));
