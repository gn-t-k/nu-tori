// scripts/apple-ads が送る口の絞りと、Apple に渡す client secret を、作ったその場の鍵で確かめる
"use strict";

const assert = require("node:assert/strict");
const { generateKeyPairSync, verify } = require("node:crypto");
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");
const { describe, it, before } = require("node:test");
const { assertReadRoute, needsAdAccount, signClientSecret } = require("./apple-ads");
const { ExpectedFailure } = require("./expected-failure.js");

describe("送る口の絞り", () => {
  describe("自分の権限を読む GET のとき", () => {
    it("通すこと", () => {
      assert.doesNotThrow(() => assertReadRoute("GET", "/v1/acls"));
    });
  });

  describe("1件を読む GET のとき", () => {
    it("通すこと", () => {
      assert.doesNotThrow(() => assertReadRoute("GET", "/v1/campaigns/123"));
    });
  });

  describe("一覧の /query のとき", () => {
    it("通すこと", () => {
      assert.doesNotThrow(() => assertReadRoute("POST", "/v1/campaigns/query"));
    });
  });

  describe("検索語のレポートの /query のとき", () => {
    it("通すこと", () => {
      assert.doesNotThrow(() => assertReadRoute("POST", "/v1/reports/apps/searchterms/query"));
    });
  });

  describe("検索語の人気度の /query のとき", () => {
    it("通すこと", () => {
      assert.doesNotThrow(() => assertReadRoute("POST", "/v1/insights/apps/search-term-popularity/query"));
    });
  });

  describe("推奨キーワードの /query のとき", () => {
    it("通すこと", () => {
      assert.doesNotThrow(() => assertReadRoute("POST", "/v1/suggestions/keywords/query"));
    });
  });

  describe("推奨の日予算を当てる /apply のとき", () => {
    it("断ること", () => {
      assert.throws(() => assertReadRoute("POST", "/v1/recommendations/daily-budgets/apply"), ExpectedFailure);
    });
  });

  describe("推奨を退ける /dismiss のとき", () => {
    it("断ること", () => {
      assert.throws(() => assertReadRoute("POST", "/v1/recommendations/daily-budgets/dismiss"), ExpectedFailure);
    });
  });

  describe("まとめて作る bulk- のとき", () => {
    it("断ること", () => {
      assert.throws(() => assertReadRoute("POST", "/v1/keywords/bulk-create"), ExpectedFailure);
    });
  });

  describe("/query で終わらない POST のとき", () => {
    it("断ること", () => {
      assert.throws(() => assertReadRoute("POST", "/v1/campaigns"), ExpectedFailure);
    });
  });

  describe("書き換える PUT のとき", () => {
    it("断ること", () => {
      assert.throws(() => assertReadRoute("PUT", "/v1/campaigns/123"), ExpectedFailure);
    });
  });

  describe("消す DELETE のとき", () => {
    it("断ること", () => {
      assert.throws(() => assertReadRoute("DELETE", "/v1/campaigns/123"), ExpectedFailure);
    });
  });

  describe("/query で終わるが、並べていない前置きの POST のとき", () => {
    it("断ること", () => {
      assert.throws(() => assertReadRoute("POST", "/v1/budget-orders/query"), ExpectedFailure);
    });
  });

  describe("読む口を GET で頼んだが、その口が POST だけのとき", () => {
    it("断ること", () => {
      assert.throws(() => assertReadRoute("GET", "/v1/reports/apps/campaigns/query"), ExpectedFailure);
    });
  });
});

describe("広告アカウントの文脈", () => {
  it("自分と組織を読む口には付けないこと", () => {
    assert.equal(needsAdAccount("/v1/me"), false);
    assert.equal(needsAdAccount("/v1/acls"), false);
    assert.equal(needsAdAccount("/v1/orgs/42"), false);
  });

  it("広告アカウントの中を読む口には付けること", () => {
    assert.equal(needsAdAccount("/v1/reports/apps/campaigns/query"), true);
    assert.equal(needsAdAccount("/v1/campaigns/123"), true);
  });
});

describe("コマンドとして呼んだとき", () => {
  const run = (...args) =>
    spawnSync(process.execPath, [join(__dirname, "apple-ads"), ...args], {
      encoding: "utf8",
      env: { PATH: process.env.PATH },
    });

  describe("鍵が無く、送らない口を頼んだとき", () => {
    let result;
    before(() => {
      result = run("query", "/v1/recommendations/daily-budgets/apply", "{}");
    });

    it("鍵を探す前に、送らないと言って止まること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /読む口でないので送らない: POST \/v1\/recommendations\/daily-budgets\/apply/);
    });
  });

  describe("鍵が無く、読む口を頼んだとき", () => {
    let result;
    before(() => {
      result = run("get", "/v1/acls");
    });

    it("Not authenticated で止まること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /^Not authenticated: NU_TORI_APPLE_ADS_CLIENT_ID/);
    });
  });

  describe("API のホストの外を頼んだとき", () => {
    let result;
    before(() => {
      result = run("get", "https://example.com/v1/acls");
    });

    it("外へは送らないと言って止まること", () => {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /api\.ads\.apple\.com の外へは送らない/);
    });
  });
});

describe("client secret", () => {
  describe("ES256 の鍵で署名したとき", () => {
    let publicKey;
    let header;
    let claims;
    let signedPart;
    let signature;
    let secondsBefore;
    let secondsAfter;

    before(() => {
      const pair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
      publicKey = pair.publicKey;
      secondsBefore = Math.floor(Date.now() / 1000);
      const jwt = signClientSecret({ clientId: "SEARCHADS.client", teamId: "SEARCHADS.team", keyId: "key-1", privateKey: pair.privateKey });
      secondsAfter = Math.floor(Date.now() / 1000);
      const [encodedHeader, encodedClaims, encodedSignature] = jwt.split(".");
      header = JSON.parse(Buffer.from(encodedHeader, "base64url").toString("utf8"));
      claims = JSON.parse(Buffer.from(encodedClaims, "base64url").toString("utf8"));
      signedPart = `${encodedHeader}.${encodedClaims}`;
      signature = Buffer.from(encodedSignature, "base64url");
    });

    it("鍵の公開鍵で ES256 の署名を確かめられること", () => {
      assert.equal(header.alg, "ES256");
      assert.equal(header.kid, "key-1");
      assert.equal(verify("sha256", Buffer.from(signedPart), { key: publicKey, dsaEncoding: "ieee-p1363" }, signature), true);
    });

    it("チームを発行元、クライアントを主体にして、Apple のトークンの受け口に宛てること", () => {
      assert.equal(claims.iss, "SEARCHADS.team");
      assert.equal(claims.sub, "SEARCHADS.client");
      assert.equal(claims.aud, "https://appleid.apple.com");
    });

    it("今の時刻に発行し、180 日より前に切れること", () => {
      assert.ok(claims.iat >= secondsBefore && claims.iat <= secondsAfter);
      assert.ok(claims.exp > claims.iat && claims.exp - claims.iat < 180 * 86400);
    });
  });
});
