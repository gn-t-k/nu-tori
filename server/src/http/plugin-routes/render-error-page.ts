import { html } from "hono/html";
import type { PluginPage } from "./respond-plugin-page";

export const renderErrorPage = (): PluginPage => ({
  title: "つなげませんでした",
  body: html`<p>
    時間が経ったか、途中でうまくいかなかったため、つなげませんでした。つなごうとしたアプリに戻って、もう一度はじめからつないでください。
  </p>`,
});
