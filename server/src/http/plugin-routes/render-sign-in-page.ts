import { html } from "hono/html";
import { pluginPaths } from "../../auth/plugin/plugin-paths";
import type { PluginPage } from "./respond-plugin-page";

export const renderSignInPage = ({
  clientId,
  oauthQuery,
}: {
  clientId: string;
  oauthQuery: string;
}): PluginPage => ({
  title: "nu-tori にサインイン",
  body: html`<p>
      <strong>${new URL(clientId).host}</strong> を nu-tori
      につなぐために、サインインしてください。iPhone のアプリと同じ Apple
      のアカウントでサインインすると、同じ記録を使えます。
    </p>
    <form method="post" action="${pluginPaths.signIn}">
      <input type="hidden" name="oauth_query" value="${oauthQuery}" />
      <button class="apple" type="submit">Apple でサインイン</button>
    </form>
    <p class="note">次の画面で、何を許すかを確かめてからつなぎます。</p>`,
});
