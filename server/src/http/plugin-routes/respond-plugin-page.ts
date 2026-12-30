import type { Context } from "hono";
import { html, raw } from "hono/html";
import type { ContentfulStatusCode } from "hono/utils/http-status";

// 色は DESIGN.md のとおりシステムの色で、値は site/public/site.css と同じ
const styles = `
:root { color-scheme: light dark; --background: #f2f2f7; --surface: #ffffff; --on-surface: #000000; --secondary: #636366; --separator: rgba(60, 60, 67, 0.29); --primary: #6155f5; --fill: #efeff0; }
@media (prefers-color-scheme: dark) { :root { --background: #000000; --surface: #1c1c1e; --on-surface: #ffffff; --secondary: #aeaeb2; --separator: rgba(84, 84, 88, 0.6); --primary: #6d7cff; --fill: #323236; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--background); color: var(--on-surface); font-family: -apple-system, BlinkMacSystemFont, "Hiragino Sans", sans-serif; font-size: 17px; line-height: 1.6; }
main { max-width: 480px; margin: 0 auto; padding: 32px 16px; }
h1 { margin: 0 0 16px; font-size: 24px; line-height: 1.4; }
a { color: var(--primary); }
.card { background: var(--surface); border-radius: 12px; padding: 16px; margin: 0 0 16px; }
.card h2 { margin: 0 0 8px; font-size: 17px; }
dl, ul { margin: 0; }
ul { padding-left: 20px; }
dt { color: var(--secondary); font-size: 15px; }
dd { margin: 0 0 12px; overflow-wrap: anywhere; }
dd:last-child { margin-bottom: 0; }
.note { color: var(--secondary); font-size: 15px; }
button { display: block; width: 100%; min-height: 50px; margin: 0 0 12px; border: 0; border-radius: 12px; font: inherit; font-weight: 600; cursor: pointer; }
button:focus-visible, a:focus-visible { outline: 3px solid var(--primary); outline-offset: 2px; }
.primary { background: var(--primary); color: #ffffff; }
.secondary { background: var(--fill); color: var(--on-surface); }
.apple { background: #000000; color: #ffffff; }
@media (prefers-color-scheme: dark) { .apple { background: #ffffff; color: #000000; } }
`;

export type PluginPage = { title: string; body: ReturnType<typeof html> };

export const respondPluginPage = (
  c: Context,
  page: PluginPage,
  status: ContentfulStatusCode = 200,
) => {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  // form-action は書かない。Chrome は送信のあとの転送先にもこれを当てるので、Apple やつなぐ相手の先の転送で止まる
  c.header(
    "content-security-policy",
    `default-src 'none'; style-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'`,
  );
  c.header("x-frame-options", "DENY");
  c.header("x-content-type-options", "nosniff");
  // no-referrer だと、フォームの送信の Origin が null になり、下の経路の CSRF の確かめで落ちる
  c.header("referrer-policy", "same-origin");
  c.header("cache-control", "no-store");
  return c.html(
    html`<!doctype html>
      <html lang="ja">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta name="robots" content="noindex" />
          <title>${page.title} - nu-tori</title>
          <style nonce="${nonce}">
            ${raw(styles)}
          </style>
        </head>
        <body>
          <main>
            <h1>${page.title}</h1>
            ${page.body}
          </main>
        </body>
      </html>`,
    status,
  );
};
