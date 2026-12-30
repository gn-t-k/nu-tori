import { env } from "cloudflare:workers";
import { app } from "../../app";

export const pluginOrigin = "https://nu-tori.example";

export type PluginBrowser = {
  get: (url: string) => Promise<Response>;
  submit: (path: string, fields: Record<string, string>) => Promise<Response>;
  postFromApple: (fields: Record<string, string>) => Promise<Response>;
  storeCookies: (response: Response) => void;
};

// クッキーを持ち回るだけのブラウザ。転送は追わない
export const createPluginBrowser = (testEnv: Env = env): PluginBrowser => {
  const cookies = new Map<string, string>();
  const storeCookies = (response: Response) => {
    for (const cookie of response.headers.getSetCookie()) {
      const [pair = ""] = cookie.split(";");
      const separator = pair.indexOf("=");
      cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
  };
  const send = async (url: string, init: RequestInit): Promise<Response> => {
    const headers = new Headers(init.headers);
    // 認可サーバーは、画面の移動かどうかをこの値で見分けて、転送か JSON かを変える
    headers.set("accept", "text/html,application/xhtml+xml");
    headers.set("cookie", Array.from(cookies, ([name, value]) => `${name}=${value}`).join("; "));
    const response = await app.request(
      new URL(url, pluginOrigin).href,
      { ...init, headers },
      testEnv,
    );
    storeCookies(response);
    return response;
  };
  const post = (url: string, fields: Record<string, string>, origin: string) =>
    send(url, { method: "POST", headers: { origin }, body: new URLSearchParams(fields) });
  return {
    get: (url) => send(url, {}),
    submit: (path, fields) => post(path, fields, pluginOrigin),
    // SameSite=Lax のクッキーは、別のサイトからの POST には付かない
    postFromApple: async (fields) =>
      app.request(
        new URL("/plugin/auth/callback/apple", pluginOrigin).href,
        {
          method: "POST",
          headers: { origin: "https://appleid.apple.com" },
          body: new URLSearchParams(fields),
        },
        testEnv,
      ),
    storeCookies,
  };
};
