import { spawnSync } from "node:child_process";

// 評価の鍵は、評価だけのワークスペース（nu-tori-evals）のキー。ANTHROPIC_API_KEY はクラウドのセッションでエージェント自身が使う名前なので避ける。
const environmentVariable = "NU_TORI_ANTHROPIC_API_KEY";
const keychainService = "nu-tori-eval";
const keychainAccount = "anthropic";

export const readEvalApiKey = (): string | undefined => {
  cached ??= { apiKey: readUncached() };
  return cached.apiKey;
};

export const missingEvalApiKeyMessage = `評価のワークスペース（nu-tori-evals）のキーを、環境変数 ${environmentVariable} か、Mac のキーチェーン（security add-generic-password -s ${keychainService} -a ${keychainAccount} -w で置く）に置いてから回す`;

// 提供元は場面ごとに呼ぶので、キーチェーンを読むのは1回の実行で1度にする（spawnSync のあいだは並べた呼び出しが止まる）
let cached: { apiKey: string | undefined } | undefined;

const readUncached = (): string | undefined => {
  const fromEnvironment = process.env[environmentVariable];
  if (fromEnvironment !== undefined || process.platform !== "darwin") {
    return fromEnvironment;
  }
  const keychain = spawnSync(
    "security",
    ["find-generic-password", "-s", keychainService, "-a", keychainAccount, "-w"],
    { encoding: "utf8" },
  );
  return keychain.status === 0 ? keychain.stdout.trim() : undefined;
};
