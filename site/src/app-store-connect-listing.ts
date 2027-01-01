import { appStoreScreenshots, type AppStoreScreenshot } from "./app-store-screenshots.ts";
import type { ListingCopy } from "./listing-copy.ts";
import { medicalDisclaimer } from "./medical-disclaimer";
import { dailyGuidePage } from "./pages/daily-guide-page";
import { privacyPage } from "./pages/privacy-page";
import { supportPage } from "./pages/support-page";
import { termsPage } from "./pages/terms-page";
import { canonicalPathOf, type SitePage } from "./site-page";
import { siteOrigin } from "./site-origin";
import { sitePages } from "./site-pages";

const publicPageUrl = (page: SitePage): string => {
  const path = canonicalPathOf(page);
  if (!sitePages.includes(page) || page.kind !== "public" || path === undefined) {
    throw new Error(`公開のページの一覧に無い: ${page.outputPath}`);
  }
  return `${siteOrigin}${path}`;
};

export const appStoreConnectListing: AppStoreConnectListing = (() => {
  const urls = {
    support: publicPageUrl(supportPage),
    marketing: siteOrigin,
    privacyPolicy: publicPageUrl(privacyPage),
    terms: publicPageUrl(termsPage),
  };
  return {
    // 名前は検索の順位に効く。最初の提出のあとは新しい版でしか直せない（#597 の3）
    name: "nu-tori：写真でダイエットの食事記録とカロリー計算",
    // 「ここまで食べていい」が分かることを「体重管理」と一緒に言う。開発者が決めた（#1189）
    subtitle: { status: "final", text: "「ここまで食べていい」が分かる体重管理" },
    // 開発者が決めた、2027年1月だけの文。2月に前の文（#1190）へ戻す
    promotionalText: {
      status: "final",
      text: "今年こそ痩せたいあなたへ。ダイエットの第一歩は食事を記録することです。何を食べたかメッセージや写真でnu-toriに教えてください。日本食品標準成分表をもとに計算します。パッケージ裏の栄養成分表示でもOK。記録さえしてくれれば、正確に近づけるのはnu-toriの仕事です。痩せるかどうか30日間無料で確かめてください。自動課金なし。",
    },
    description: {
      status: "final",
      // 段の並びは LP の節の並び（#816 の3）。LP に同じ節がある■の見出しは、LP の h2 と同じ文にする（#1189）。料金の段の3つの事実と医療の一文とリンクは残す（#597 の11、仕様 #853「文言の扱い」）
      text: [
        "ダイエットは、食べたものを送るだけで始められます。正確に近づけるのも、目標を立てるのも、nu-tori の仕事です。",
        "",
        "■ 習慣化のために手間を極限まで省きました",
        "細かい検索も、グラムの入力もいりません。そのとき楽なやり方で送ってください。",
        "・撮る: 写真を1枚送ると、AI が料理と材料と量を読み取って、カロリーと PFC（たんぱく質・脂質・炭水化物）を出します。読み取りを待たずに、アプリを閉じて食べはじめられます。",
        "・選ぶ: いつもの料理が候補に並びます。前と同じ食事も、もう一度記録できます。",
        "・書く: 撮り忘れたら、「朝はお茶漬けを食べた」のように書いて送れば、同じように記録されます。",
        "・ウィジェット対応: 今日あとどれだけ食べていいかが、カロリーでもたんぱく質などの栄養でも見えます。ホーム画面にもロック画面にも置けます。",
        "",
        "■ ざっくり送っても正確に近づける",
        "送るのは写真かひとことだけでも、計算は大ざっぱにしません。",
        "・AI が料理を材料とグラム数に分け、材料ごとに、文部科学省の日本食品標準成分表（八訂）増補2023年から近い食品を選んで計算します。",
        "・コンビニのラーメンやお弁当は、パッケージの栄養成分表示も一緒に写っていれば、表示の数字のとおりに記録します。",
        "・お店の名前と品名を書いて送ると、お店が公表している栄養の値が見つかれば、それを使います。公表値は、確かめてから1週間を過ぎると、使われたときに公式の情報を見直します。",
        "・ご飯・麺・食パンの量が分からず、カロリーが大きく変わりそうなときは、量を質問します。答えなくても記録は残ります。",
        "見積もりは実際とずれることがあります。材料と量は、あとから直せます。",
        "",
        "■ あなたの体に合わせた目標を立てる",
        "毎週、その週に食べた量と体重の動きから消費カロリーを推定し直し、次の週に食べる量の目安を決め直します。最初の目安がずれていても、記録するほど合っていきます。減らしたい人にも、増やしたい人にも、今の体重を保ちたい人にも使えます。出し方は次のページで説明しています。",
        publicPageUrl(dailyGuidePage),
        // Appleヘルスケアアプリと連係することを書く（2.5.1）
        "体重は、Appleヘルスケアアプリと連係して読み込みます。アプリから入力することもできます。",
        "",
        "■ 目標に届くまで声をかける",
        "・食べる前に: いつもの料理を選ぶと、食べたあとの残りのカロリーが先に見えます。",
        "・食べたあとに: 次の食事の考え方をひとこと伝えます。いらなければ止められます。",
        "・週のはじめに: 体重の変わり方が期限に間に合うペースかを確かめます。",
        "・外食の注文の前に: 「何がおすすめ？」と聞くと、お店が公表している値を調べて、残りのカロリーと栄養に合う品を答えます。公表している値が見つからないお店もあります。",
        "",
        "■ あなたの食べ方を覚える",
        "好みや事情を会話で話すと、覚えて次からの提案に生かします。覚えたことは一覧で見られて、いつでも直したり消したりできます。",
        "",
        "■ 痩せるかどうかを30日間無料で確かめてください",
        "アカウントを作ってから30日間、すべての機能を無料で使えます。支払いの登録は要らず、30日が過ぎても自動で課金されることはありません。続けるときは、アプリの中からサブスクリプション（自動更新・有料）を始めてください。いつでも解約できます。アプリの中に広告は出ません。",
        "",
        "■ ご注意",
        medicalDisclaimer,
        "",
        `利用規約: ${urls.terms}`,
        `プライバシーポリシー: ${urls.privacyPolicy}`,
      ].join("\n"),
    },
    // 名前・サブタイトル・カテゴリの語は入れない。サブタイトルを書き直したら、そこに入った語を抜く（#597 の5）
    keywords: "食事管理,体重記録,栄養,PFC,バランス,痩せる,にゅーとり,減量,増量",
    screenshots: appStoreScreenshots,
    // 審査とのやりとりは英語で書く。会社の名前は審査へのメモにだけ書き、掲載情報には書かない（仕様 #853「審査に出す」）
    reviewNotes: [
      "Sign-in: nu-tori uses Sign in with Apple only, so we do not provide a demo account. Please sign in with your own Apple Account. A new account starts a 30-day free trial with all features.",
      "",
      'Subscription: Tap the person icon at the top right of the timeline to open the Account screen (アカウント), then tap "サブスクリプション" at the top to reach the purchase screen. Our production server also accepts Sandbox purchases, so you can complete a purchase there.',
      "",
      "Health: nu-tori reads body weight from Health and writes the nutrition of recorded meals to Health.",
      "",
      "External services: Anthropic (Claude) estimates meals from photos and text and writes replies. Cloudflare hosts the server, the database and the photos. Sentry receives crash and error reports. PostHog receives usage statistics. None of them is used for tracking.",
      "",
      'Citations (Guideline 1.4.1): The sources of the estimated energy expenditure, the daily calorie target and the protein, fat and carbohydrate targets are listed on the "1日の目安の出典" (Sources of the daily target) screen, with links to each source. Open it from "1日の目安の出典 ›" below the medical note on the goal setup pages, or below the daily target card on the goal screen (tap the goal button at the top left of the timeline). The source of the nutrition values of meals is on "栄養の出典 ›" (Nutrition sources) on the meal screen, for meals that use the Standard Tables of Food Composition in Japan.',
      "",
      'Ratings: After a week of use with meals recorded on at least 5 days, the timeline shows a card below the next weekly review, only once, that asks for suggestions and a rating. The App Store review page opens only when the user taps "App Store を開く" (Open the App Store) on the card. The card does not cover the screen, does not limit any feature and offers no reward. The same link is always on the Account screen as "App Store で評価する" (Rate on the App Store).',
      "",
      "nu-tori is not a medical device and does not give medical advice.",
    ].join("\n"),
    urls,
    // 氏名はリポジトリに書かず、最初の提出の wizard で開発者がこの後ろに足した（#597 の14）
    copyrightPrefix: "2026 ",
    primaryCategory: "ヘルスケア／フィットネス",
  };
})();

export type AppStoreConnectListing = {
  name: string;
  subtitle: ListingCopy;
  promotionalText: ListingCopy;
  description: ListingCopy;
  keywords: string;
  screenshots: readonly AppStoreScreenshot[];
  reviewNotes: string;
  // terms は App Store Connect の欄ではないが、説明文に載せる（3.1.2）
  urls: { support: string; marketing: string; privacyPolicy: string; terms: string };
  copyrightPrefix: string;
  primaryCategory: string;
};

export const draftListingFields = (listing: AppStoreConnectListing): string[] => {
  const copies: readonly { field: string; copy: ListingCopy }[] = [
    { field: "subtitle", copy: listing.subtitle },
    { field: "promotionalText", copy: listing.promotionalText },
    { field: "description", copy: listing.description },
    ...listing.screenshots.flatMap(({ name, headline, caption }) => [
      { field: `screenshots.${name}.headline`, copy: headline },
      { field: `screenshots.${name}.caption`, copy: caption },
    ]),
  ];
  return copies.filter(({ copy }) => copy.status === "draft").map(({ field }) => field);
};
