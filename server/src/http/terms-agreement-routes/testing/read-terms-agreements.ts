import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { getAccountDurableObject } from "../../../durable-object/get-account-durable-object";

export const readTermsAgreements = (accountId: string) =>
  runInDurableObject(getAccountDurableObject(env, accountId), (_, state) =>
    state.storage.sql
      .exec(
        "SELECT id, terms_version, agreement_screen, agreed_at FROM terms_agreements ORDER BY rowid",
      )
      .toArray(),
  );
