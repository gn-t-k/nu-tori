import { createDeviceClient } from "../device-client";
import { runPluginConnection } from "../run-plugin-connection";

const baseUrl = process.env["E2E_BASE_URL"];
const signInSecret = process.env["E2E_SIGN_IN_SECRET"];
if (baseUrl === undefined || baseUrl === "" || signInSecret === undefined || signInSecret === "") {
  console.error("E2E_BASE_URL と E2E_SIGN_IN_SECRET を環境変数で渡す");
  process.exit(2);
}

try {
  const device = createDeviceClient({
    baseUrl,
    signInSecret,
    send: (url, init) => fetch(url, init),
    // oxlint-disable-next-line nu-tori/no-random-uuid -- 確かめの端末の ID で、記録の ID として比べない
    deviceId: crypto.randomUUID(),
  });
  await runPluginConnection({
    baseUrl,
    signInSecret,
    session: await device.signIn(),
    log: (message) => console.log(message),
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
