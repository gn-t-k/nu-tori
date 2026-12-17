import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { generateRecordId } from "../../domain/record-id";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import {
  mockRevokeAppleRefreshTokenError,
  mockRevokeAppleRefreshTokenOk,
} from "../../auth/revoke-apple-refresh-token/revoke-apple-refresh-token.mock";
import { RevokeAppleRefreshTokenError } from "../../auth/revoke-apple-refresh-token";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import {
  mockPhotosBucketDeleteError,
  mockPhotosBucketListOk,
} from "../../meal/durable-object/testing/photos-bucket.mock";
import { mockCaptureExceptionOk } from "../../observability/capture-exception.mock";
import { DeletePostHogPersonError } from "../../observability/delete-posthog-person";
import {
  mockDeletePostHogPersonError,
  mockDeletePostHogPersonOk,
} from "../../observability/delete-posthog-person/delete-posthog-person.mock";
import { hashAppleSub } from "../../subscription/d1/testing/hash-apple-sub";
import { app } from "../app";
import { signInTestAccount } from "../testing";

describe("アカウントの削除", () => {
  describe("記録のあるアカウントでサインインしているとき", () => {
    let signedIn: { accountId: string; sessionToken: string };
    let revokeSpy: ReturnType<typeof mockRevokeAppleRefreshTokenOk>;
    let appleUserId: string;
    beforeEach(async () => {
      mockAppleKeysEndpointOk();
      mockExchangeAppleAuthorizationCodeOk({ refreshToken: "apple-refresh-token" });
      revokeSpy = mockRevokeAppleRefreshTokenOk();
      appleUserId = generateRecordId();
      signedIn = await signInTestAccount(appleUserId);
      await runInDurableObject(getAccountDurableObject(env, signedIn.accountId), (_, state) => {
        state.storage.sql.exec("CREATE TABLE deletion_check_records (id TEXT PRIMARY KEY)");
      });
    });

    test("Apple の refresh token を取り消すこと", async () => {
      await deleteSignedInAccount(signedIn.sessionToken, env);
      expect(revokeSpy).toHaveBeenCalledWith(expect.anything(), "apple-refresh-token");
    });

    test("記録を消すこと", async () => {
      await deleteSignedInAccount(signedIn.sessionToken, env);
      const tables = await runInDurableObject(
        getAccountDurableObject(env, signedIn.accountId),
        (_, state) =>
          state.storage.sql
            .exec("SELECT name FROM sqlite_master WHERE name = 'deletion_check_records'")
            .toArray(),
      );
      expect(tables).toEqual([]);
    });

    test("アカウントと Apple の refresh token の行を消すこと", async () => {
      await deleteSignedInAccount(signedIn.sessionToken, env);
      const rows = await env.DB.prepare(
        `SELECT
           (SELECT COUNT(*) FROM "user" WHERE "id" = ?1) AS users,
           (SELECT COUNT(*) FROM apple_refresh_tokens WHERE account_id = ?1) AS appleRefreshTokens`,
      )
        .bind(signedIn.accountId)
        .first();
      expect(rows).toEqual({ users: 0, appleRefreshTokens: 0 });
    });

    describe("消したあと", () => {
      beforeEach(async () => {
        await deleteSignedInAccount(signedIn.sessionToken, env);
      });

      test("Apple の sub を今の版の鍵でハッシュにして残すこと", async () => {
        const rows = await env.DB.prepare(
          "SELECT apple_sub_hash AS appleSubHash, key_version AS keyVersion FROM free_trial_usages WHERE apple_sub_hash IN (?1, ?2)",
        )
          .bind(await hashAppleSub(appleUserId, 1), await hashAppleSub(appleUserId, 2))
          .all();
        expect(rows.results).toEqual([
          { appleSubHash: await hashAppleSub(appleUserId, 2), keyVersion: 2 },
        ]);
      });

      test("セッションを受け付けないこと", async () => {
        const response = await deleteSignedInAccount(signedIn.sessionToken, env);
        expect(response.status).toBe(401);
      });
    });
  });

  describe("D1 に課金の行のあるアカウントでサインインしているとき", () => {
    let signedIn: { accountId: string; sessionToken: string };
    beforeEach(async () => {
      mockAppleKeysEndpointOk();
      mockExchangeAppleAuthorizationCodeOk();
      mockRevokeAppleRefreshTokenOk();
      signedIn = await signInTestAccount(generateRecordId());
      await env.DB.batch([
        env.DB.prepare("INSERT INTO test_users (account_id) VALUES (?)").bind(signedIn.accountId),
        env.DB.prepare(
          "INSERT INTO app_account_tokens (account_id, app_account_token) VALUES (?, ?)",
        ).bind(signedIn.accountId, generateRecordId()),
        env.DB.prepare(
          "INSERT INTO app_store_subscription_routes (id, account_id, environment, app_store_original_transaction_id) VALUES (?, ?, 'sandbox', ?)",
        ).bind(generateRecordId(), signedIn.accountId, generateRecordId()),
      ]);
    });

    test("テストユーザー、購入者のトークン、サブスクリプションの案内の行を消すこと", async () => {
      await deleteSignedInAccount(signedIn.sessionToken, env);
      const rows = await env.DB.prepare(
        `SELECT
           (SELECT COUNT(*) FROM test_users WHERE account_id = ?1) AS testUsers,
           (SELECT COUNT(*) FROM app_account_tokens WHERE account_id = ?1) AS appAccountTokens,
           (SELECT COUNT(*) FROM app_store_subscription_routes WHERE account_id = ?1) AS appStoreSubscriptionRoutes`,
      )
        .bind(signedIn.accountId)
        .first();
      expect(rows).toEqual({ testUsers: 0, appAccountTokens: 0, appStoreSubscriptionRoutes: 0 });
    });
  });

  describe("同じ Apple ID のハッシュがもう残っているとき", () => {
    let signedIn: { accountId: string; sessionToken: string };
    let appleUserId: string;
    beforeEach(async () => {
      mockAppleKeysEndpointOk();
      mockExchangeAppleAuthorizationCodeOk();
      mockRevokeAppleRefreshTokenOk();
      appleUserId = generateRecordId();
      signedIn = await signInTestAccount(appleUserId);
      await env.DB.prepare(
        "INSERT INTO free_trial_usages (id, apple_sub_hash, key_version) VALUES (?, ?, 2)",
      )
        .bind(generateRecordId(), await hashAppleSub(appleUserId, 2))
        .run();
    });

    test("削除を終え、ハッシュの行を増やさないこと", async () => {
      const response = await deleteSignedInAccount(signedIn.sessionToken, env);
      const row = await env.DB.prepare(
        "SELECT COUNT(*) AS count FROM free_trial_usages WHERE apple_sub_hash = ?",
      )
        .bind(await hashAppleSub(appleUserId, 2))
        .first();
      expect({ status: response.status, row }).toEqual({ status: 204, row: { count: 1 } });
    });
  });

  describe("PostHog に送る環境（本番）でサインインしているとき", () => {
    let accountId: string;
    let sessionToken: string;
    let productionEnv: Env;
    let deletePostHogPersonSpy: ReturnType<typeof mockDeletePostHogPersonOk>;
    beforeEach(async () => {
      mockAppleKeysEndpointOk();
      mockExchangeAppleAuthorizationCodeOk();
      mockRevokeAppleRefreshTokenOk();
      deletePostHogPersonSpy = mockDeletePostHogPersonOk();
      ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
      productionEnv = {
        ...env,
        POSTHOG_PROJECT_ID: "12345",
        POSTHOG_PERSONAL_API_KEY: "phx_test",
      };
    });

    test("PostHog の人と出来事を消すこと", async () => {
      await deleteSignedInAccount(sessionToken, productionEnv);
      expect(deletePostHogPersonSpy).toHaveBeenCalledWith(
        { projectId: "12345", personalApiKey: "phx_test" },
        accountId,
      );
    });

    test("最後の PostHog の人の削除は、記録を消したあとに頼むこと", async () => {
      await runInDurableObject(getAccountDurableObject(env, accountId), (_, state) => {
        state.storage.sql.exec("CREATE TABLE deletion_check_records (id TEXT PRIMARY KEY)");
      });
      const recordsLeftAtEachRequest: boolean[] = [];
      deletePostHogPersonSpy.mockImplementation(async () => {
        recordsLeftAtEachRequest.push(
          (await listDeletionCheckTables(accountId, "deletion_check_records")).length > 0,
        );
      });
      await deleteSignedInAccount(sessionToken, productionEnv);
      expect(recordsLeftAtEachRequest.at(-1)).toBe(false);
    });
  });

  describe("写真の控えのあるアカウントでサインインしているとき", () => {
    let signedIn: { accountId: string; sessionToken: string };
    let otherAccountId: string;
    beforeEach(async () => {
      mockAppleKeysEndpointOk();
      mockExchangeAppleAuthorizationCodeOk();
      mockRevokeAppleRefreshTokenOk();
      signedIn = await signInTestAccount(generateRecordId());
      otherAccountId = generateRecordId();
      await env.PHOTOS.put(`${signedIn.accountId}/meal-photos/photo-1`, "jpeg");
      await env.PHOTOS.put(`${otherAccountId}/meal-photos/photo-1`, "jpeg");
    });

    test("そのアカウントの接頭辞の写真の控えを消し、ほかのアカウントの控えは消さないこと", async () => {
      await deleteSignedInAccount(signedIn.sessionToken, env);
      expect(await listPhotoKeys(signedIn.accountId)).toEqual([]);
      expect(await listPhotoKeys(otherAccountId)).toEqual([
        `${otherAccountId}/meal-photos/photo-1`,
      ]);
    });

    describe("写真の控えが一覧の1頁に収まらないとき", () => {
      beforeEach(async () => {
        // 1頁の既定の上限（1000件）を超える数を置くと、負荷の高いときに置くだけでテストの時間の上限を超えるので、1頁を1件に絞る。
        mockPhotosBucketListOk(1);
        await env.PHOTOS.put(`${signedIn.accountId}/meal-photos/photo-2`, "jpeg");
        await env.PHOTOS.put(`${signedIn.accountId}/meal-photos/photo-3`, "jpeg");
      });

      test("すべての頁の写真の控えを消すこと", async () => {
        await deleteSignedInAccount(signedIn.sessionToken, env);
        expect(await listPhotoKeys(signedIn.accountId)).toEqual([]);
      });
    });
  });

  describe("Better Auth の行を消す前後に、記録と写真の控えが入り込むとき", () => {
    let accountId: string;
    let sessionToken: string;
    beforeEach(async () => {
      mockAppleKeysEndpointOk();
      mockExchangeAppleAuthorizationCodeOk();
      mockRevokeAppleRefreshTokenOk();
      ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
      mockRecordDeletionFollowedBy(async () => {
        await runInDurableObject(getAccountDurableObject(env, accountId), (_, state) => {
          state.storage.sql.exec("CREATE TABLE deletion_check_late_records (id TEXT PRIMARY KEY)");
        });
        await env.PHOTOS.put(`${accountId}/meal-photos/late-photo`, "jpeg");
      });
    });

    test("2回目の削除で、入り込んだ記録を消すこと", async () => {
      await deleteSignedInAccount(sessionToken, env);
      const tables = await runInDurableObject(getAccountDurableObject(env, accountId), (_, state) =>
        state.storage.sql
          .exec("SELECT name FROM sqlite_master WHERE name = 'deletion_check_late_records'")
          .toArray(),
      );
      expect(tables).toEqual([]);
    });

    test("2回目の削除で、入り込んだ写真の控えを消すこと", async () => {
      await deleteSignedInAccount(sessionToken, env);
      expect(await listPhotoKeys(accountId)).toEqual([]);
    });
  });

  describe("2回目の写真の控えの削除に失敗したとき", () => {
    let accountId: string;
    let sessionToken: string;
    let captureExceptionSpy: ReturnType<typeof mockCaptureExceptionOk>;
    beforeEach(async () => {
      mockAppleKeysEndpointOk();
      mockExchangeAppleAuthorizationCodeOk();
      mockRevokeAppleRefreshTokenOk();
      captureExceptionSpy = mockCaptureExceptionOk();
      ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
      mockRecordDeletionFollowedBy(async () => {
        await env.PHOTOS.put(`${accountId}/meal-photos/late-photo`, "jpeg");
        mockPhotosBucketDeleteError(new Error("R2 が落ちている"));
      });
    });

    test("Sentry に送り、削除は終えること", async () => {
      const response = await deleteSignedInAccount(sessionToken, env);
      expect(response.status).toBe(204);
      expect(captureExceptionSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "AccountDeletionLateSweepFailedError",
          stage: "delete_meal_photo_files",
        }),
      );
    });
  });

  describe("最後の PostHog の人の削除に失敗したとき", () => {
    let sessionToken: string;
    let productionEnv: Env;
    let captureExceptionSpy: ReturnType<typeof mockCaptureExceptionOk>;
    beforeEach(async () => {
      mockAppleKeysEndpointOk();
      mockExchangeAppleAuthorizationCodeOk();
      mockRevokeAppleRefreshTokenOk();
      captureExceptionSpy = mockCaptureExceptionOk();
      ({ sessionToken } = await signInTestAccount(generateRecordId()));
      productionEnv = {
        ...env,
        POSTHOG_PROJECT_ID: "12345",
        POSTHOG_PERSONAL_API_KEY: "phx_test",
      };
      mockDeletePostHogPersonOk()
        .mockResolvedValueOnce()
        .mockRejectedValueOnce(new DeletePostHogPersonError({ reason: "503" }));
    });

    test("Sentry に送り、削除は終えること", async () => {
      const response = await deleteSignedInAccount(sessionToken, productionEnv);
      expect(response.status).toBe(204);
      expect(captureExceptionSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "AccountDeletionLateSweepFailedError",
          stage: "delete_analytics_events",
        }),
      );
    });
  });

  describe("Apple の取り消しに一度失敗したとき", () => {
    let sessionToken: string;
    beforeEach(async () => {
      mockAppleKeysEndpointOk();
      mockExchangeAppleAuthorizationCodeOk();
      ({ sessionToken } = await signInTestAccount(generateRecordId()));
      mockRevokeAppleRefreshTokenError(new RevokeAppleRefreshTokenError({ status: 503 }));
      await deleteSignedInAccount(sessionToken, env);
      mockRevokeAppleRefreshTokenOk();
    });

    test("同じセッションでやり直せること", async () => {
      const response = await deleteSignedInAccount(sessionToken, env);
      expect(response.status).toBe(204);
    });
  });

  describe("PostHog の人の削除に一度失敗したとき", () => {
    let accountId: string;
    let sessionToken: string;
    let productionEnv: Env;
    let response: Response;
    beforeEach(async () => {
      mockAppleKeysEndpointOk();
      mockExchangeAppleAuthorizationCodeOk();
      mockRevokeAppleRefreshTokenOk();
      ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
      productionEnv = {
        ...env,
        POSTHOG_PROJECT_ID: "12345",
        POSTHOG_PERSONAL_API_KEY: "phx_test",
      };
      await runInDurableObject(getAccountDurableObject(env, accountId), (_, state) => {
        state.storage.sql.exec("CREATE TABLE deletion_check_records (id TEXT PRIMARY KEY)");
      });
      mockDeletePostHogPersonError(new DeletePostHogPersonError({ reason: "503" }));
      response = await deleteSignedInAccount(sessionToken, productionEnv);
    });

    test("記録を消さずに 500 を返すこと", async () => {
      expect({
        status: response.status,
        tables: await listDeletionCheckTables(accountId, "deletion_check_records"),
      }).toEqual({ status: 500, tables: [{ name: "deletion_check_records" }] });
    });

    describe("同じセッションでやり直したとき", () => {
      beforeEach(async () => {
        mockDeletePostHogPersonOk();
        response = await deleteSignedInAccount(sessionToken, productionEnv);
      });

      test("記録とアカウントを消して終えること", async () => {
        expect({
          status: response.status,
          tables: await listDeletionCheckTables(accountId, "deletion_check_records"),
          users: await countUsers(accountId),
        }).toEqual({ status: 204, tables: [], users: 0 });
      });
    });
  });

  describe("写真の控えの削除に一度失敗したとき", () => {
    let accountId: string;
    let sessionToken: string;
    let response: Response;
    let photosBucketDeleteSpy: ReturnType<typeof mockPhotosBucketDeleteError>;
    beforeEach(async () => {
      mockAppleKeysEndpointOk();
      mockExchangeAppleAuthorizationCodeOk();
      mockRevokeAppleRefreshTokenOk();
      ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
      await runInDurableObject(getAccountDurableObject(env, accountId), (_, state) => {
        state.storage.sql.exec("CREATE TABLE deletion_check_records (id TEXT PRIMARY KEY)");
      });
      await env.PHOTOS.put(`${accountId}/meal-photos/photo-1`, "jpeg");
      photosBucketDeleteSpy = mockPhotosBucketDeleteError(new Error("R2 が落ちている"));
      response = await deleteSignedInAccount(sessionToken, env);
    });

    test("記録を消さずに 500 を返すこと", async () => {
      expect({
        status: response.status,
        tables: await listDeletionCheckTables(accountId, "deletion_check_records"),
      }).toEqual({ status: 500, tables: [{ name: "deletion_check_records" }] });
    });

    describe("同じセッションでやり直したとき", () => {
      beforeEach(async () => {
        photosBucketDeleteSpy.mockRestore();
        response = await deleteSignedInAccount(sessionToken, env);
      });

      test("記録と写真の控えとアカウントを消して終えること", async () => {
        expect({
          status: response.status,
          tables: await listDeletionCheckTables(accountId, "deletion_check_records"),
          photoKeys: await listPhotoKeys(accountId),
          users: await countUsers(accountId),
        }).toEqual({ status: 204, tables: [], photoKeys: [], users: 0 });
      });
    });
  });
});

const deleteSignedInAccount = (sessionToken: string, workerEnv: Env) =>
  app.request(
    "/v1/account",
    { method: "DELETE", headers: { authorization: `Bearer ${sessionToken}` } },
    workerEnv,
  );

const listPhotoKeys = async (accountId: string) =>
  (await env.PHOTOS.list({ prefix: `${accountId}/meal-photos/` })).objects.map(({ key }) => key);

const mockRecordDeletionFollowedBy = (arrive: () => Promise<void>) => {
  const get = env.ACCOUNT.get.bind(env.ACCOUNT);
  return vi.spyOn(env.ACCOUNT, "get").mockImplementationOnce(
    (id, options) =>
      new Proxy(get(id, options), {
        get: (stub, property) =>
          property === "deleteRecords"
            ? async () => {
                await stub.deleteRecords();
                await arrive();
              }
            : Reflect.get(stub, property),
      }),
  );
};

const listDeletionCheckTables = (accountId: string, tableName: string) =>
  runInDurableObject(getAccountDurableObject(env, accountId), (_, state) =>
    state.storage.sql.exec("SELECT name FROM sqlite_master WHERE name = ?", tableName).toArray(),
  );

const countUsers = async (accountId: string) =>
  (await env.DB.prepare('SELECT COUNT(*) AS count FROM "user" WHERE "id" = ?')
    .bind(accountId)
    .first<{ count: number }>("count")) ?? 0;
