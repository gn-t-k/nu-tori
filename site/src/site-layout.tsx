import { useContext, type Child } from "hono/jsx";
import { raw } from "hono/html";
import { AppStoreBadgePlacement } from "./app-store-badge-placement";
import { breakAtPhrases } from "./break-at-phrases";
import { siteOrigin } from "./site-origin";
import { canonicalPathOf, type SitePage } from "./site-page";
import { webAnalytics } from "./web-analytics";

export const SiteLayout = ({
  page,
  pages,
  children,
}: {
  page: SitePage;
  pages: readonly SitePage[];
  children: Child;
}) => {
  const canonicalPath = canonicalPathOf(page);
  return (
    <AppStoreBadgePlacement.Provider value={{ placed: false }}>
      {raw("<!doctype html>")}
      <html lang="ja">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>{page.title}</title>
          <meta name="description" content={page.description} />
          <meta property="og:site_name" content="nu-tori" />
          <meta property="og:type" content="website" />
          <meta property="og:title" content={page.title} />
          <meta property="og:description" content={page.description} />
          <meta name="twitter:card" content="summary" />
          {canonicalPath === undefined ? (
            <meta name="robots" content="noindex" />
          ) : (
            <>
              <link rel="canonical" href={`${siteOrigin}${canonicalPath}`} />
              <meta property="og:url" content={`${siteOrigin}${canonicalPath}`} />
            </>
          )}
          <link rel="stylesheet" href="/site.css" />
          <script
            defer
            src={webAnalytics.beaconScriptUrl}
            data-cf-beacon={JSON.stringify({ token: webAnalytics.token })}
          />
        </head>
        <body>
          <header class="site-header">
            <a class="site-name" href="/">
              nu-tori
            </a>
          </header>
          <main>{children}</main>
          <footer class="site-footer">
            <nav>
              <ul>
                {pages.flatMap((linked) =>
                  linked.kind === "public"
                    ? [
                        <li>
                          <a href={linked.outputPath}>{linked.footerLabel}</a>
                        </li>,
                      ]
                    : [],
                )}
              </ul>
            </nav>
            <p>
              {breakAtPhrases(
                "医療の|助言では|ありません。|持病の|ある方は、|医師に|相談してください。",
              )}
            </p>
            <p>nu-tori for iPhone</p>
            <AppleTrademarkNotice />
          </footer>
        </body>
      </html>
    </AppStoreBadgePlacement.Provider>
  );
};

// Apple のバッジの決まりで、商標の行はバッジを置いたページの足にだけ1回置く
const AppleTrademarkNotice = () =>
  useContext(AppStoreBadgePlacement)?.placed === true ? (
    <p>
      {breakAtPhrases(
        "Apple および| Apple ロゴは、|米国|および|その他の|国で|登録された| Apple Inc. の|商標です。|App Store は、|米国|および|その他の|国で|登録された| Apple Inc. の|サービスマークです。",
      )}
    </p>
  ) : null;
