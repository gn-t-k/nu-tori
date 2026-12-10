import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { runMainFlow } from "../run-main-flow";

const baseUrl = process.env["E2E_BASE_URL"];
const signInSecret = process.env["E2E_SIGN_IN_SECRET"];
if (baseUrl === undefined || baseUrl === "" || signInSecret === undefined || signInSecret === "") {
  console.error("E2E_BASE_URL と E2E_SIGN_IN_SECRET を環境変数で渡す");
  process.exit(2);
}

const readSeconds = (name: string, fallback: number): number => {
  const value = process.env[name];
  if (value === undefined || value === "") {
    return fallback;
  }
  const seconds = Number(value);
  if (!Number.isInteger(seconds) || seconds <= 0) {
    console.error(`${name} は正の整数の秒で渡す（${value}）`);
    process.exit(2);
  }
  return seconds;
};

try {
  await runMainFlow({
    baseUrl,
    signInSecret,
    photo: await readFile(join(import.meta.dirname, "..", "photos", "oyakodon.jpg")),
    send: (url, init) => fetch(url, init),
    estimationTimeoutMs: readSeconds("E2E_ESTIMATION_TIMEOUT_SECONDS", 180) * 1000,
    replyTimeoutMs: readSeconds("E2E_REPLY_TIMEOUT_SECONDS", 120) * 1000,
    pollIntervalMs: 5000,
    log: (message) => console.log(message),
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
