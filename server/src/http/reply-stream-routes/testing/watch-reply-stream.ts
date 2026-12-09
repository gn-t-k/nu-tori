import { env } from "cloudflare:workers";
import { app } from "../../app";

export const watchReplyStream = (sessionToken: string, sentTextId: string) =>
  app.request(
    `/v1/sent-texts/${sentTextId}/reply-stream`,
    { headers: { authorization: `Bearer ${sessionToken}` } },
    env,
  );
