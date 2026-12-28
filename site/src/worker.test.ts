import { beforeEach, describe, expect, test } from "vitest";
import type { LearnArticle } from "./learn/learn-article";
import { learnArticles } from "./learn/learn-articles";
import stepShots from "./pages/landing-a/step-shots.json";
import { notFoundPage } from "./pages/not-found-page";
import { securityHeaders } from "./security-headers";
import { medicalDisclaimer } from "./medical-disclaimer";
import { canonicalPathOf } from "./site-page";
import { sitePages } from "./site-pages";
import { subscriptionPrices } from "./subscription-prices";
import { fetchSite } from "./testing/fetch-site";
import { fetchSiteWithoutLandingVariants } from "./testing/fetch-site-without-landing-variants";
import { fetchSiteWithLandingVariants } from "./testing/fetch-site-with-landing-variants";
import { fetchSiteWithLearnPagesListed } from "./testing/fetch-site-with-learn-pages-listed";

describe("nu-tori.app の配信", () => {
  describe("プライバシーポリシー", () => {
    let response: Response;
    beforeEach(async () => {
      response = await fetchSite("/privacy");
    });

    test("/privacy が 200 で返ること（アプリが開く URL）", () => {
      expect(response.status).toBe(200);
    });

    test("サポートのページがリンクする、外国にある第三者への提供の目印を持つこと", async () => {
      expect(await response.text()).toContain('id="overseas-transfer"');
    });

    test("問い合わせのフォームとメールの窓口へリンクすること", async () => {
      const body = await response.text();
      expect(body).toContain('<a href="https://forms.gle/FVJZQyoeTYeM3AFk7">');
      expect(body).toContain('<a href="mailto:support@nu-tori.app">');
    });

    test("外枠の足からサポートと告知のページへリンクすること", async () => {
      const body = await response.text();
      expect(body).toContain('<a href="/support">');
      expect(body).toContain('<a href="/announcements">');
    });

    test("外枠の足から利用規約と特定商取引法に基づく表記へリンクすること", async () => {
      const body = await response.text();
      expect(body).toContain('<a href="/terms">');
      expect(body).toContain('<a href="/legal">');
    });
  });

  describe("サポート", () => {
    let response: Response;
    beforeEach(async () => {
      response = await fetchSite("/support");
    });

    test("/support が 200 で返ること（App Store Connect に入れる URL）", () => {
      expect(response.status).toBe(200);
    });

    test("問い合わせのフォームと、メールの窓口と、告知のページへリンクすること", async () => {
      const body = await response.text();
      expect(body).toContain('<a href="https://forms.gle/FVJZQyoeTYeM3AFk7">');
      expect(body).toContain('<a href="mailto:support@nu-tori.app">');
      expect(body).toContain('<a href="/announcements">');
    });

    test("メールの送り先の案内から、プライバシーポリシーの外国にある第三者への提供の節へリンクすること", async () => {
      expect(await response.text()).toContain('<a href="/privacy#overseas-transfer">');
    });
  });

  describe("お店の方へのページ", () => {
    let response: Response;
    beforeEach(async () => {
      response = await fetchSite("/for-restaurants");
    });

    test("/for-restaurants が 200 で返ること（お店のサイトを読むときの User-Agent が指す URL）", () => {
      expect(response.status).toBe(200);
    });

    test("断りと誤りの連絡先として、問い合わせのフォームとメールの窓口へリンクすること", async () => {
      const body = await response.text();
      expect(body).toContain('<a href="https://forms.gle/FVJZQyoeTYeM3AFk7">');
      expect(body).toContain('<a href="mailto:support@nu-tori.app">');
    });

    test("検索に載せず、外枠の足と sitemap.xml に並べないこと", async () => {
      expect(await response.text()).toContain('<meta name="robots" content="noindex"/>');
      expect(await (await fetchSite("/privacy")).text()).not.toContain('href="/for-restaurants"');
      expect(await (await fetchSite("/sitemap.xml")).text()).not.toContain("/for-restaurants");
    });
  });

  describe("告知のページ", () => {
    let response: Response;
    beforeEach(async () => {
      response = await fetchSite("/announcements");
    });

    test("/announcements が 200 で返ること（アプリが開けないときに読む URL）", () => {
      expect(response.status).toBe(200);
    });

    test("告知の問い合わせ先として、サポートのページへリンクすること", async () => {
      expect(await response.text()).toContain('<a href="/support">');
    });
  });

  describe("利用規約", () => {
    let response: Response;
    beforeEach(async () => {
      response = await fetchSite("/terms");
    });

    test("/terms が 200 で返ること（課金画面とサインインの画面が開く URL）", () => {
      expect(response.status).toBe(200);
    });

    test("同意の対象のプライバシーポリシーと、問い合わせの先のサポートのページへリンクすること", async () => {
      const body = await response.text();
      expect(body).toContain('<a href="/privacy">');
      expect(body).toContain('<a href="/support">');
    });

    test("価格を、特定商取引法に基づく表記で示すこと", async () => {
      expect(await response.text()).toContain('<a href="/legal">');
    });
  });

  describe("特定商取引法に基づく表記", () => {
    let response: Response;
    beforeEach(async () => {
      response = await fetchSite("/legal");
    });

    test("/legal が 200 で返ること（課金画面が開く URL）", () => {
      expect(response.status).toBe(200);
    });

    test("住所・電話番号の請求の窓口として、メールの窓口とサポートのページへリンクすること", async () => {
      const body = await response.text();
      expect(body).toContain('<a href="mailto:support@nu-tori.app">');
      expect(body).toContain('<a href="/support">');
    });
  });

  describe("出し方のページ", () => {
    let response: Response;
    beforeEach(async () => {
      response = await fetchSite("/daily-guide");
    });

    test("/daily-guide が 200 で返ること（目標の設定と目標の画面が開く URL）", () => {
      expect(response.status).toBe(200);
    });

    test("出典の節の目印があること（審査への返事が #sources を指す。#900）", async () => {
      expect(await response.text()).toContain('id="sources"');
    });
  });

  // 並びが6本にそろうまでは隠す（#1111）
  describe("考え方のページ", () => {
    let articlePaths: string[];
    beforeEach(() => {
      articlePaths = learnArticles.map(learnArticlePath);
    });

    describe("一覧", () => {
      let response: Response;
      beforeEach(async () => {
        response = await fetchSite("/learn");
      });

      test("/learn が 200 で返り、並びの順に各ページへリンクすること", async () => {
        expect(response.status).toBe(200);
        const body = await response.text();
        const positions = articlePaths.map((path) => body.indexOf(`<a href="${path}">`));
        expect(positions).not.toContain(-1);
        expect(positions).toEqual(positions.toSorted((a, b) => a - b));
      });

      test("出典の節の目印があり、各ページの出典のリンクが全部あること", async () => {
        const body = await response.text();
        expect(body).toContain('id="sources"');
        expect(learnArticles.flatMap(sourceLinksOf).filter((link) => !body.includes(link))).toEqual(
          [],
        );
      });
    });

    describe("1問ずつのページ", () => {
      let pages: { path: string; article: LearnArticle; status: number; body: string }[];
      beforeEach(async () => {
        pages = await Promise.all(
          learnArticles.map(async (article) => {
            const path = learnArticlePath(article);
            const response = await fetchSite(path);
            return { path, article, status: response.status, body: await response.text() };
          }),
        );
      });

      test("どれも 200 で返ること", () => {
        expect(pages.map(({ path, status }) => ({ path, status }))).toEqual(
          articlePaths.map((path) => ({ path, status: 200 })),
        );
      });

      test("どれも一覧へ戻るリンクと出典の節の目印を持つこと", () => {
        expect(
          pages.map(({ path, body }) => ({
            path,
            hasIndexLink: body.includes('<a href="/learn">'),
            hasSources: body.includes('id="sources"'),
          })),
        ).toEqual(articlePaths.map((path) => ({ path, hasIndexLink: true, hasSources: true })));
      });

      test("どれも自分の出典のリンクを全部持つこと", () => {
        expect(
          pages.map(({ path, article, body }) => ({
            path,
            missingSourceLinks: sourceLinksOf(article).filter((link) => !body.includes(link)),
          })),
        ).toEqual(articlePaths.map((path) => ({ path, missingSourceLinks: [] })));
      });

      test("どれも医療の助言ではないことの一文を持つこと", () => {
        expect(
          pages.map(({ path, body }) => ({
            path,
            hasDisclaimer: body.includes(medicalDisclaimer),
          })),
        ).toEqual(articlePaths.map((path) => ({ path, hasDisclaimer: true })));
      });

      describe("最後でないページ", () => {
        test("並びの次のページへリンクすること", () => {
          const notLast = pages.slice(0, -1);
          expect(
            notLast.map(({ path, body }, index) => ({
              path,
              hasNextLink: body.includes(`<a href="${articlePaths[index + 1]}" rel="next">`),
            })),
          ).toEqual(notLast.map(({ path }) => ({ path, hasNextLink: true })));
        });
      });

      describe("並びの最後のページ", () => {
        test("次のページへのリンクが無いこと", () => {
          const last = pages.at(-1);
          if (last === undefined) throw new Error("learnArticles is empty");
          expect(last.body).not.toContain('rel="next"');
        });
      });
    });

    describe("隠しているとき（本番の並びが6本に足りない）", () => {
      test("外枠の足に、一覧へのリンクも1問ずつのページも無いこと", async () => {
        const body = await (await fetchSite("/privacy")).text();
        expect(
          ["/learn", ...articlePaths].filter((path) => body.includes(`href="${path}"`)),
        ).toEqual([]);
      });

      test("sitemap.xml に考え方のページが無いこと", async () => {
        expect(await (await fetchSite("/sitemap.xml")).text()).not.toContain("/learn");
      });

      test("一覧と各ページが noindex で、正規の URL を持たないこと", async () => {
        const paths = ["/learn", ...articlePaths];
        const results = await Promise.all(
          paths.map(async (path) => {
            const body = await (await fetchSite(path)).text();
            return {
              path,
              noindex: body.includes('<meta name="robots" content="noindex"/>'),
              hasCanonical: body.includes('rel="canonical"'),
            };
          }),
        );
        expect(results).toEqual(
          paths.map((path) => ({ path, noindex: true, hasCanonical: false })),
        );
      });
    });

    describe("隠すのを外したとき", () => {
      test("外枠の足から一覧へリンクし、1問ずつのページは並ばないこと", async () => {
        const body = await (await fetchSiteWithLearnPagesListed("/privacy")).text();
        expect(body).toContain('<a href="/learn">');
        expect(articlePaths.filter((path) => body.includes(`href="${path}"`))).toEqual([]);
      });

      test("sitemap.xml に一覧と各ページの正規の URL が並ぶこと", async () => {
        const sitemap = await (await fetchSiteWithLearnPagesListed("/sitemap.xml")).text();
        expect(
          ["/learn", ...articlePaths].filter(
            (path) => !sitemap.includes(`<loc>https://nu-tori.app${path}</loc>`),
          ),
        ).toEqual([]);
      });

      test("一覧と各ページの正規の URL が自分のパスで、noindex でないこと", async () => {
        const paths = ["/learn", ...articlePaths];
        const results = await Promise.all(
          paths.map(async (path) => {
            const body = await (await fetchSiteWithLearnPagesListed(path)).text();
            return {
              path,
              hasOwnCanonical: body.includes(
                `<link rel="canonical" href="https://nu-tori.app${path}"/>`,
              ),
              noindex: body.includes('content="noindex"'),
            };
          }),
        );
        expect(results).toEqual(
          paths.map((path) => ({ path, hasOwnCanonical: true, noindex: false })),
        );
      });
    });
  });

  describe("ページの一覧の検索に載せるページ", () => {
    let indexedPages: { canonicalPath: string; title: string }[];
    beforeEach(() => {
      indexedPages = sitePages.flatMap((page) => {
        const canonicalPath = canonicalPathOf(page);
        return canonicalPath === undefined ? [] : [{ canonicalPath, title: page.title }];
      });
    });

    test("どれも正規の URL で 200 と自分の <title> を返すこと", async () => {
      const results = await Promise.all(
        indexedPages.map(async (page) => {
          const response = await fetchSite(page.canonicalPath);
          const body = await response.text();
          return {
            path: page.canonicalPath,
            status: response.status,
            hasTitle: body.includes(`<title>${page.title}</title>`),
          };
        }),
      );
      expect(results).toEqual(
        indexedPages.map((page) => ({ path: page.canonicalPath, status: 200, hasTitle: true })),
      );
    });
  });

  describe("Cloudflare Web Analytics のビーコン", () => {
    let pagePaths: string[];
    beforeEach(() => {
      pagePaths = [
        "/",
        "/no-such-page",
        ...sitePages.flatMap((page) => canonicalPathOf(page) ?? []),
      ];
    });

    test("LP と 404 のページを含む、どのページにもサイトのトークンを持つビーコンがあること", async () => {
      const results = await Promise.all(
        pagePaths.map(async (path) => {
          const body = await (await fetchSite(path)).text();
          return {
            path,
            hasBeacon:
              body.includes('src="https://static.cloudflareinsights.com/beacon.min.js"') &&
              body.includes("5b7ef7db1a48416e99daa88b371967e9"),
          };
        }),
      );
      expect(results).toEqual(pagePaths.map((path) => ({ path, hasBeacon: true })));
    });
  });

  describe("ページで読み書きしてよい先（Content-Security-Policy）", () => {
    let directives: string[];
    beforeEach(async () => {
      const policy = (await fetchSite("/privacy")).headers.get("Content-Security-Policy") ?? "";
      directives = policy.split(";").map((directive) => directive.trim());
    });

    test("自分のオリジンとビーコンのスクリプトだけを読ませること", () => {
      expect(directives).toContain("script-src 'self' https://static.cloudflareinsights.com");
    });

    test("自分のオリジンとビーコンの送り先だけに送らせること", () => {
      expect(directives).toContain("connect-src 'self' https://cloudflareinsights.com");
    });
  });

  describe("App Store のバッジの画像", () => {
    let response: Response;
    beforeEach(async () => {
      response = await fetchSite("/app-store-badge.svg");
    });

    // Apple の SVG は色を style 属性で付けるので、ページと同じ決まりでは直に開いたときに色と文字が消える
    test("style 属性だけを許し、ほかは何も読ませない決まりを1つだけ付けること", () => {
      expect(response.headers.get("Content-Security-Policy")).toBe(
        "default-src 'none'; style-src 'unsafe-inline'",
      );
    });
  });

  describe("本番の設定（LP_VARIANTS が a だけ）の /", () => {
    test("版 a のページを 200 で返すこと", async () => {
      const response = await fetchSite("/");
      expect(response.status).toBe(200);
      expect(await response.text()).toContain(campaignLinkOfVariantA);
    });
  });

  describe("LP の版が無いとき（LP_VARIANTS が空）", () => {
    let response: Response;
    let privacyResponse: Response;
    beforeEach(async () => {
      response = await fetchSiteWithoutLandingVariants("/");
      privacyResponse = await fetchSite("/privacy");
    });

    test("/ が仮のページを 200 で返すこと", async () => {
      expect(response.status).toBe(200);
      const body = await response.text();
      expect(body).toContain('<link rel="canonical" href="https://nu-tori.app/"/>');
      expect(body).not.toContain("ct=lp-");
    });

    test("仮のページから公開のページへリンクすること", async () => {
      expect(await response.text()).toContain('<a href="/privacy">');
    });

    test("Cookie を付けないこと", () => {
      expect(response.headers.has("Set-Cookie")).toBe(false);
    });

    test("/privacy と同じセキュリティのヘッダーを付けること", () => {
      expect(Object.values(pickSecurityHeaders(response))).not.toContain(null);
      expect(pickSecurityHeaders(response)).toEqual(pickSecurityHeaders(privacyResponse));
    });

    test("共有のキャッシュに置かせず、Cookie ごとに分けさせること", () => {
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
      expect(response.headers.get("Vary")).toBe("Cookie");
    });
  });

  describe("LP の版があるとき", () => {
    describe("版の Cookie を持たない人の /", () => {
      let response: Response;
      let privacyResponse: Response;
      beforeEach(async () => {
        response = await fetchSiteWithLandingVariants("/");
        privacyResponse = await fetchSite("/privacy");
      });

      test("乱数が引いた版 b のページを 200 で返すこと", async () => {
        expect(response.status).toBe(200);
        expect(await response.text()).toContain(campaignLinkOfVariantB);
      });

      test("版 b の Cookie を付けること", () => {
        expect(response.headers.get("Set-Cookie")).toBe(
          "nu_tori_lp=b; Max-Age=2592000; Path=/; HttpOnly; Secure; SameSite=Lax",
        );
      });

      test("/privacy と同じセキュリティのヘッダーを付けること", () => {
        expect(Object.values(pickSecurityHeaders(response))).not.toContain(null);
        expect(pickSecurityHeaders(response)).toEqual(pickSecurityHeaders(privacyResponse));
      });

      test("共有のキャッシュに置かせず、Cookie ごとに分けさせること", () => {
        expect(response.headers.get("Cache-Control")).toBe("private, no-store");
        expect(response.headers.get("Vary")).toBe("Cookie");
      });
    });

    describe("一覧にある版 a の Cookie を持つ人の /", () => {
      let response: Response;
      beforeEach(async () => {
        response = await fetchSiteWithLandingVariants("/", {
          headers: { Cookie: "nu_tori_lp=a" },
        });
      });

      test("同じ版 a のページを返すこと", async () => {
        expect(await response.text()).toContain(campaignLinkOfVariantA);
      });

      test("Cookie を付け直さないこと", () => {
        expect(response.headers.has("Set-Cookie")).toBe(false);
      });
    });

    describe("一覧に無い版の Cookie を持つ人の /", () => {
      let response: Response;
      beforeEach(async () => {
        response = await fetchSiteWithLandingVariants("/", {
          headers: { Cookie: "nu_tori_lp=retired" },
        });
      });

      test("一覧から乱数が引いた版 b のページを返すこと", async () => {
        expect(await response.text()).toContain(campaignLinkOfVariantB);
      });

      test("版 b の Cookie で上書きすること", () => {
        expect(response.headers.get("Set-Cookie")).toBe(
          "nu_tori_lp=b; Max-Age=2592000; Path=/; HttpOnly; Secure; SameSite=Lax",
        );
      });
    });

    describe("版のページ", () => {
      let variantABody: string;
      let variantBBody: string;
      beforeEach(async () => {
        variantABody = await (
          await fetchSiteWithLandingVariants("/", { headers: { Cookie: "nu_tori_lp=a" } })
        ).text();
        variantBBody = await (
          await fetchSiteWithLandingVariants("/", { headers: { Cookie: "nu_tori_lp=b" } })
        ).text();
      });

      test("バッジのリンクが、提供者のトークンと自分の版の ct を持つこと", () => {
        expect(variantABody).toContain(campaignLinkOfVariantA);
        expect(variantBBody).toContain(campaignLinkOfVariantB);
      });

      test("版 a の最後の節の文のリンクも、バッジと同じ自分の版の ct のリンクであること", () => {
        expect(variantABody.split(campaignLinkOfVariantA).length - 1).toBe(2);
      });

      const jsonLdsOfVariantA = (type: string) =>
        [...variantABody.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
          .map(([, json]) => {
            if (json === undefined) throw new Error();
            return JSON.parse(json);
          })
          .filter((jsonLd) => jsonLd["@type"] === type);

      test("版 a が、特定商取引法に基づく表記と同じ価格の SoftwareApplication の構造化データを1つ持ち、評価を持たないこと", () => {
        const jsonLds = jsonLdsOfVariantA("SoftwareApplication");
        expect(jsonLds).toHaveLength(1);
        expect(jsonLds[0]).toMatchObject({
          "@type": "SoftwareApplication",
          operatingSystem: "iOS",
          applicationCategory: "HealthApplication",
          offers: [
            { price: String(subscriptionPrices.monthlyYen), priceCurrency: "JPY" },
            { price: String(subscriptionPrices.yearlyYen), priceCurrency: "JPY" },
          ],
        });
        expect(jsonLds[0]).not.toHaveProperty("aggregateRating");
      });

      test("版 a の FAQPage の構造化データの問いと答えが、どれもページに見えている文であること", () => {
        const jsonLds = jsonLdsOfVariantA("FAQPage");
        expect(jsonLds).toHaveLength(1);
        const questions: { name: string; acceptedAnswer: { text: string } }[] =
          jsonLds[0].mainEntity;
        expect(questions.length).toBeGreaterThan(0);
        const visibleText = variantABody.replaceAll("<wbr/>", "");
        const invisibleTexts = questions
          .flatMap(({ name, acceptedAnswer }) => [name, acceptedAnswer.text])
          .filter((text) => !visibleText.includes(`>${text}<`));
        expect(invisibleTexts).toEqual([]);
      });

      test("版 a が、合成のコマンドが書き出した手順の絵3枚を、書き出した幅と高さで持つこと", () => {
        const images = [...variantABody.matchAll(/<img [^>]*>/g)].map(([image]) => image);
        for (const { src, width, height } of Object.values(stepShots)) {
          const image = images.find((candidate) => candidate.includes(` src="${src}"`));
          expect(image).toBeDefined();
          expect(image).toContain(` width="${width}"`);
          expect(image).toContain(` height="${height}"`);
        }
      });

      test("版 a が読むスクリプトと画像が、自分のオリジンから 200 で返ること", async () => {
        const paths = [...variantABody.matchAll(/ src="(\/[^"]*)"/g)].map(([, path]) => {
          if (path === undefined) throw new Error();
          return path;
        });
        expect(paths).toContain("/landing-a.js");
        const statuses = await Promise.all(
          paths.map(async (path) => [path, (await fetchSite(path)).status]),
        );
        expect(statuses).toEqual(paths.map((path) => [path, 200]));
      });
    });
  });

  describe("LP の版の中のパスを直に開いたとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await fetchSite("/_lp/_placeholder/", { redirect: "manual" });
    });

    test("/ へ 301 で転送すること", () => {
      expect(response.status).toBe(301);
      expect(response.headers.get("Location")).toBe("/");
    });
  });

  describe("一覧に無いパスを開いたとき", () => {
    let response: Response;
    beforeEach(async () => {
      response = await fetchSite("/no-such-page");
    });

    test("404 で返ること", () => {
      expect(response.status).toBe(404);
    });

    test("404 のページを返すこと", async () => {
      expect(await response.text()).toContain(`<title>${notFoundPage.title}</title>`);
    });
  });

  describe("sitemap.xml の中身", () => {
    let sitemap: string;
    beforeEach(async () => {
      sitemap = await (await fetchSite("/sitemap.xml")).text();
    });

    test("LP とプライバシーポリシーの正規の URL が並ぶこと", () => {
      expect(sitemap).toContain("<loc>https://nu-tori.app/</loc>");
      expect(sitemap).toContain("<loc>https://nu-tori.app/privacy</loc>");
    });

    test("サポートと告知のページの正規の URL が並ぶこと", () => {
      expect(sitemap).toContain("<loc>https://nu-tori.app/support</loc>");
      expect(sitemap).toContain("<loc>https://nu-tori.app/announcements</loc>");
    });

    test("出し方のページの正規の URL が並ぶこと", () => {
      expect(sitemap).toContain("<loc>https://nu-tori.app/daily-guide</loc>");
    });

    test("利用規約と特定商取引法に基づく表記の正規の URL が並ぶこと", () => {
      expect(sitemap).toContain("<loc>https://nu-tori.app/terms</loc>");
      expect(sitemap).toContain("<loc>https://nu-tori.app/legal</loc>");
    });

    test("LP の版の中のパスが無いこと", () => {
      expect(sitemap).not.toContain("/_lp/");
    });

    test("404 のページが無いこと", () => {
      expect(sitemap).not.toContain("404");
    });
  });

  describe("robots.txt の中身", () => {
    let robots: string;
    beforeEach(async () => {
      robots = await (await fetchSite("/robots.txt")).text();
    });

    test("全部を許し、sitemap.xml を指すこと", () => {
      expect(robots).toBe("User-agent: *\nAllow: /\n\nSitemap: https://nu-tori.app/sitemap.xml\n");
    });
  });
});

// HTML の属性なので & は &amp; で書き出される
const campaignLinkOfVariantA =
  'href="https://apps.apple.com/jp/app/apple-store/id6816842705?pt=128288724&amp;ct=lp-a&amp;mt=8"';
const campaignLinkOfVariantB =
  'href="https://apps.apple.com/jp/app/apple-store/id6816842705?pt=128288724&amp;ct=lp-b&amp;mt=8"';

const pickSecurityHeaders = (from: Response) =>
  Object.fromEntries(Object.keys(securityHeaders).map((name) => [name, from.headers.get(name)]));

const learnArticlePath = (article: LearnArticle) => `/learn/${article.slug}`;

const sourceLinksOf = (article: LearnArticle) =>
  article.sources.map((source) => `<a href="${source.url}">`);
