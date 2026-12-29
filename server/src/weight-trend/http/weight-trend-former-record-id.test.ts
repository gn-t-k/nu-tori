import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { generateRecordId } from "../../domain/record-id";
import { signInTestAccount } from "../../http/testing";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { createWeightRecordWrite } from "../../weight-record/http/testing/create-weight-record-write";
import { weightTrendRecordId } from "../domain/weight-trend-record-id";

describe("記録の ID を UUID にそろえる前の体重の傾向の変更が残っているとき", () => {
  let sessionToken: string;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    let accountId: string;
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    await readRows(
      accountId,
      "INSERT INTO record_changes (record_type, record_id) VALUES ('weight_trend', 'weight_trend')",
    );
    await pushSyncWrites(sessionToken, { writes: [createWeightRecordWrite()] });
  });

  test("0 から取り直すと、昔の ID の変更でも、無くなった変更でなく今の傾向が届くこと", async () => {
    const { changes } = await (await pullSyncChanges(sessionToken)).json<PullResult>();

    expect(
      changes
        .filter(({ recordId }) => ["weight_trend", weightTrendRecordId].includes(recordId))
        .filter(({ kind }) => kind.startsWith("weight_trend"))
        .map(({ kind, recordId }) => ({ kind, recordId })),
    ).toEqual([
      { kind: "weight_trend", recordId: "weight_trend" },
      { kind: "weight_trend", recordId: weightTrendRecordId },
    ]);
  });
});
