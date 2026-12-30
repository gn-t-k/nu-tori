import { html } from "hono/html";
import { pluginPaths } from "../../auth/plugin/plugin-paths";
import type { PluginPage } from "./respond-plugin-page";

export const renderConsentPage = ({
  clientId,
  clientName,
  redirectUri,
  oauthQuery,
}: {
  clientId: string;
  clientName: string | undefined;
  redirectUri: string;
  oauthQuery: string;
}): PluginPage => {
  const { host: redirectHost, hostname } = new URL(redirectUri);
  return {
    title: "nu-tori につなぎますか？",
    body: html`<div class="card">
        <dl>
          <dt>相手が名乗っている名前（nu-tori は確かめていません）</dt>
          <dd>${clientName ?? "名前なし"}</dd>
          <dt>相手のホスト</dt>
          <dd><strong>${new URL(clientId).host}</strong></dd>
          <dt>相手の ID</dt>
          <dd>${clientId}</dd>
          <dt>許したあとに戻る先</dt>
          <dd>
            <strong>${redirectHost}</strong>${
              hostname === "localhost" || hostname === "127.0.0.1"
                ? "（この端末で動いているアプリ。自分で始めた覚えがなければ、許さないでください）"
                : ""
            }
          </dd>
        </dl>
      </div>
      <div class="card">
        <h2>許すこと</h2>
        <ul>
          <li>食事と体重の記録を読む</li>
          <li>食事と体重の記録を書く</li>
        </ul>
      </div>
      <p>
        許すと、上の相手に記録が渡ります。<a
          href="https://nu-tori.app/terms"
          target="_blank"
          rel="noopener"
          >利用規約</a
        >と<a href="https://nu-tori.app/privacy" target="_blank" rel="noopener"
          >プライバシーポリシー</a
        >を確かめてから続けてください。続けると、これらに同意したことになります。
      </p>
      <form method="post" action="${pluginPaths.consent}">
        <input type="hidden" name="oauth_query" value="${oauthQuery}" />
        <button class="primary" type="submit" name="decision" value="accept">同意してつなぐ</button>
        <button class="secondary" type="submit" name="decision" value="deny">つながない</button>
      </form>`,
  };
};
