import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import { subscriptionD1Tables } from "../../../subscription/d1/subscription-d1-tables";

export const markTestUser = async (accountId: string): Promise<void> => {
  await drizzle(env.DB).insert(subscriptionD1Tables.testUsers).values({ accountId });
};
